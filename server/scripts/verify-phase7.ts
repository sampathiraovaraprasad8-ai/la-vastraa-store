import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { env } from '../src/config/env.js';

function signSessionId(sid: string): string {
  const sig = crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(sid)
    .digest('base64')
    .replace(/=+$/, '');
  return `vasanthi.sid=${encodeURIComponent(`s:${sid}.${sig}`)}`;
}

async function createDbSessionCookie(userId: string): Promise<{
  sid: string;
  cookie: string;
}> {
  const sid = `p7_${crypto.randomBytes(16).toString('hex')}`;
  const expire = new Date(Date.now() + 3600 * 1000);
  const sessJson = JSON.stringify({
    cookie: {
      originalMaxAge: 3600 * 1000,
      expires: expire.toISOString(),
      httpOnly: true,
      path: '/',
    },
    passport: { user: userId },
  });

  await prisma.$executeRaw`
    INSERT INTO "session" ("sid", "sess", "expire")
    VALUES (${sid}, ${sessJson}::json, ${expire})
  `;

  return { sid, cookie: signSessionId(sid) };
}

async function apiJson<T = unknown>(
  baseUrl: string,
  path: string,
  options: {
    method?: string;
    cookie?: string;
    body?: unknown;
  } = {},
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.cookie ? { Cookie: options.cookie } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

async function main() {
  const app = createApp();
  const server = await new Promise<http.Server>((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  const address = server.address();
  assert(address && typeof address === 'object', 'Failed to bind ephemeral port');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const suffix = crypto.randomBytes(4).toString('hex');
  const createdSessionIds: string[] = [];
  let adminUserId = '';
  let customerAId = '';
  let customerBId = '';
  let disabledCustomerId = '';
  let testCategoryId = '';
  let testProductId = '';
  const testNewsletterEmail = `p7_newsletter_${suffix}@example.com`;
  const createdOrderIds: string[] = [];

  try {
    console.log(`Phase 7 integration suite running against ${baseUrl}\n`);

    // 1. Public endpoints
    const health = await apiJson<{ status: string; service: string; database: string }>(
      baseUrl,
      '/api/health',
    );
    assert.equal(health.status, 200);
    assert.equal(health.data.service, 'la-vastraa-api');
    assert.equal(health.data.database, 'connected');
    console.log('✓ 1a. Health endpoint reports connected PostgreSQL');

    const authStatus = await apiJson<{ googleOAuthConfigured: boolean }>(
      baseUrl,
      '/api/auth/status',
    );
    assert.equal(authStatus.status, 200);
    assert.equal(typeof authStatus.data.googleOAuthConfigured, 'boolean');

    const productList = await apiJson<{
      products: { id: string; slug: string }[];
      pagination: { total: number };
    }>(baseUrl, '/api/products?sort=price_desc&limit=12');
    assert.equal(productList.status, 200);
    assert(productList.data.products.length >= 1, 'Expected seeded products');

    const promoOk = await apiJson<{ code: string; discountInr: number }>(
      baseUrl,
      '/api/promos/validate',
      { method: 'POST', body: { code: 'vasanthi10', subtotalInr: 24800 } },
    );
    assert.equal(promoOk.status, 200);
    assert.equal(promoOk.data.code, 'VASANTHI10');
    assert.equal(promoOk.data.discountInr, 2480);

    const promoBad = await apiJson(baseUrl, '/api/promos/validate', {
      method: 'POST',
      body: { code: 'INVALIDCODE99', subtotalInr: 24800 },
    });
    assert.equal(promoBad.status, 404);

    const nlRes = await apiJson<{ email: string }>(baseUrl, '/api/newsletter', {
      method: 'POST',
      body: { email: testNewsletterEmail },
    });
    assert.equal(nlRes.status, 201);
    console.log('✓ 1b. Public catalog, promo validation, and newsletter verified');

    // Provision synthetic test users (Admin, Customer A, Customer B, Disabled)
    const [adminUser, customerA, customerB, disabledUser] = await Promise.all([
      prisma.user.create({
        data: {
          email: `p7_admin_${suffix}@example.com`,
          name: 'Phase7 Test Admin',
          role: 'ADMIN',
          isActive: true,
        },
      }),
      prisma.user.create({
        data: {
          email: `p7_cust_a_${suffix}@example.com`,
          name: 'Phase7 Customer A',
          role: 'CUSTOMER',
          isActive: true,
        },
      }),
      prisma.user.create({
        data: {
          email: `p7_cust_b_${suffix}@example.com`,
          name: 'Phase7 Customer B',
          role: 'CUSTOMER',
          isActive: true,
        },
      }),
      prisma.user.create({
        data: {
          email: `p7_disabled_${suffix}@example.com`,
          name: 'Phase7 Disabled User',
          role: 'CUSTOMER',
          isActive: false,
        },
      }),
    ]);

    adminUserId = adminUser.id;
    customerAId = customerA.id;
    customerBId = customerB.id;
    disabledCustomerId = disabledUser.id;

    const [adminSess, custASess, custBSess, disabledSess] = await Promise.all([
      createDbSessionCookie(adminUserId),
      createDbSessionCookie(customerAId),
      createDbSessionCookie(customerBId),
      createDbSessionCookie(disabledCustomerId),
    ]);
    createdSessionIds.push(
      adminSess.sid,
      custASess.sid,
      custBSess.sid,
      disabledSess.sid,
    );

    // 2. Unauthenticated & RBAC enforcement
    for (const ep of [
      '/api/account/me',
      '/api/cart',
      '/api/orders',
      '/api/wishlist',
      '/api/admin/overview',
      '/api/admin/orders',
    ]) {
      const res = await apiJson(baseUrl, ep);
      assert.equal(res.status, 401, `Expected 401 on unauthenticated ${ep}`);
    }

    for (const [method, ep] of [
      ['GET', '/api/admin/overview'],
      ['GET', '/api/admin/customers'],
      ['POST', '/api/admin/products'],
      ['PATCH', '/api/admin/customers/fake-id'],
    ] as const) {
      const res = await apiJson(baseUrl, ep, {
        method,
        cookie: custASess.cookie,
        body: method === 'GET' ? undefined : {},
      });
      assert.equal(res.status, 403, `Expected 403 for CUSTOMER on ${method} ${ep}`);
    }

    const disabledMe = await apiJson(baseUrl, '/api/account/me', {
      cookie: disabledSess.cookie,
    });
    assert.equal(disabledMe.status, 401, 'Disabled user session must fail auth');
    console.log('✓ 2. Unauthenticated 401, RBAC 403, and disabled-account guards verified');

    // 3. Admin CRUD & security input guards
    const badImageRes = await apiJson(baseUrl, '/api/admin/products', {
      method: 'POST',
      cookie: adminSess.cookie,
      body: {
        title: 'XSS Guard Test',
        slug: `p7-xss-${suffix}`,
        description: 'Testing URL schema guard',
        fabric: 'Silk',
        weave: 'Handloom',
        careInstructions: 'Dry clean only',
        blouseDetails: 'Included',
        colorName: 'Maroon',
        colorHex: '#4A1420',
        priceInr: 20000,
        stockCount: 1,
        categoryId: 'invalid',
        images: [{ url: 'javascript:alert(1)' }],
      },
    });
    assert.equal(badImageRes.status, 400, 'Unsafe javascript: URL must be rejected');

    const catRes = await apiJson<{ category: { id: string } }>(
      baseUrl,
      '/api/admin/categories',
      {
        method: 'POST',
        cookie: adminSess.cookie,
        body: {
          name: `Phase7 Silks ${suffix}`,
          slug: `p7-silks-${suffix}`,
          description: 'Temporary Phase 7 test collection',
          sortOrder: 99,
        },
      },
    );
    assert.equal(catRes.status, 201);
    testCategoryId = catRes.data.category.id;

    const prodRes = await apiJson<{ product: { id: string; stockCount: number } }>(
      baseUrl,
      '/api/admin/products',
      {
        method: 'POST',
        cookie: adminSess.cookie,
        body: {
          title: `Phase7 Test Kanjivaram ${suffix}`,
          slug: `p7-kanjivaram-${suffix}`,
          subtitle: 'PHASE 7 TEST',
          description: 'Temporary test saree for Phase 7 atomic stock & order verification.',
          fabric: 'Pure Mulberry Silk',
          weave: 'Handloom',
          careInstructions: 'Dry clean only',
          blouseDetails: 'Unstitched Silk Blouse Piece',
          colorName: 'Royal Maroon',
          colorHex: '#4A1420',
          priceInr: 20000,
          stockCount: 2,
          categoryId: testCategoryId,
          images: [{ url: '/images/saree-maroon-kumud.png', altText: 'Test Saree' }],
        },
      },
    );
    assert.equal(prodRes.status, 201);
    testProductId = prodRes.data.product.id;

    const selfDemote = await apiJson(
      baseUrl,
      `/api/admin/customers/${adminUserId}`,
      {
        method: 'PATCH',
        cookie: adminSess.cookie,
        body: { role: 'CUSTOMER', isActive: false },
      },
    );
    assert.equal(selfDemote.status, 400, 'Admin cannot self-demote or self-disable');
    console.log('✓ 3. Admin CRUD, URL XSS guard, and self-lockout guard verified');

    // 4. Customer A end-to-end flow + Bank/UPI checkout
    const profilePatch = await apiJson<{ profile: { phone: string } }>(
      baseUrl,
      '/api/account/profile',
      {
        method: 'PATCH',
        cookie: custASess.cookie,
        body: { name: 'Phase7 Customer A Verified', phone: '9876543210' },
      },
    );
    assert.equal(profilePatch.status, 200);
    assert.equal(profilePatch.data.profile.phone, '9876543210');

    const addrRes = await apiJson<{ address: { id: string } }>(
      baseUrl,
      '/api/account/addresses',
      {
        method: 'POST',
        cookie: custASess.cookie,
        body: {
          fullName: 'Ananya Rao',
          phone: '9876543210',
          line1: '42 Heritage Enclave, Banjara Hills',
          city: 'Hyderabad',
          state: 'Telangana',
          postalCode: '500034',
          isDefault: true,
        },
      },
    );
    assert.equal(addrRes.status, 201);
    const addrAId = addrRes.data.address.id;

    const wishlistRes = await apiJson<{ saved: boolean }>(
      baseUrl,
      `/api/wishlist/${testProductId}`,
      { method: 'POST', cookie: custASess.cookie },
    );
    assert.equal(wishlistRes.status, 200);
    assert.equal(wishlistRes.data.saved, true);

    const addCartRes = await apiJson<{
      items: { id: string; quantity: number }[];
      summary: { totalInr: number };
    }>(baseUrl, '/api/cart/items', {
      method: 'POST',
      cookie: custASess.cookie,
      body: { productId: testProductId, quantity: 1 },
    });
    assert.equal(addCartRes.status, 201);
    assert.equal(addCartRes.data.items.length, 1);
    const cartItemAId = addCartRes.data.items[0].id;

    const badUtrCheckout = await apiJson(baseUrl, '/api/orders', {
      method: 'POST',
      cookie: custASess.cookie,
      body: {
        contactEmail: customerA.email,
        shippingAddress: {
          fullName: 'Ananya Rao',
          phone: '9876543210',
          line1: '42 Heritage Enclave',
          city: 'Hyderabad',
          state: 'Telangana',
          postalCode: '500034',
        },
        paymentMethod: 'BANK_UPI_TRANSFER',
        paymentReference: '123',
      },
    });
    assert.equal(badUtrCheckout.status, 400, 'Short UTR must fail validation');

    const orderARes = await apiJson<{
      order: {
        id: string;
        orderNumber: string;
        paymentStatus: string;
        discountInr: number;
        shippingInr: number;
        totalInr: number;
      };
    }>(baseUrl, '/api/orders', {
      method: 'POST',
      cookie: custASess.cookie,
      body: {
        contactEmail: customerA.email,
        shippingAddress: {
          fullName: 'Ananya Rao',
          phone: '9876543210',
          line1: '42 Heritage Enclave',
          city: 'Hyderabad',
          state: 'Telangana',
          postalCode: '500034',
        },
        paymentMethod: 'BANK_UPI_TRANSFER',
        paymentReference: `UTR${suffix}99`,
        promoCode: 'VASANTHI10',
      },
    });
    assert.equal(orderARes.status, 201);
    createdOrderIds.push(orderARes.data.order.id);
    assert.equal(orderARes.data.order.paymentStatus, 'AWAITING_VERIFICATION');
    assert.equal(orderARes.data.order.discountInr, 2000);
    assert.equal(orderARes.data.order.shippingInr, 0);
    assert.equal(orderARes.data.order.totalInr, 18000);

    const cartAfterCheckout = await apiJson<{ items: unknown[] }>(
      baseUrl,
      '/api/cart',
      { cookie: custASess.cookie },
    );
    assert.equal(cartAfterCheckout.data.items.length, 0);

    const stockAfterOrderA = await prisma.product.findUniqueOrThrow({
      where: { id: testProductId },
      select: { stockCount: true },
    });
    assert.equal(stockAfterOrderA.stockCount, 1);
    console.log('✓ 4. Customer Bank/UPI checkout, promo calculation, cart clear & stock decrement verified');

    // 5. Cross-user IDOR isolation (Customer B vs Customer A)
    const idorOrder = await apiJson(
      baseUrl,
      `/api/orders/${orderARes.data.order.orderNumber}`,
      { cookie: custBSess.cookie },
    );
    assert.equal(idorOrder.status, 404, 'IDOR: Customer B must not view Customer A order');

    const custBOrders = await apiJson<{ orders: { id: string }[] }>(
      baseUrl,
      '/api/orders',
      { cookie: custBSess.cookie },
    );
    assert.equal(custBOrders.data.orders.length, 0);

    const idorAddrPatch = await apiJson(
      baseUrl,
      `/api/account/addresses/${addrAId}`,
      {
        method: 'PATCH',
        cookie: custBSess.cookie,
        body: {
          fullName: 'Hijacked',
          phone: '9999999999',
          line1: 'Hack St',
          city: 'Delhi',
          state: 'Delhi',
          postalCode: '110001',
        },
      },
    );
    assert.equal(idorAddrPatch.status, 404, 'IDOR: Customer B must not modify Customer A address');

    const idorCartDel = await apiJson(
      baseUrl,
      `/api/cart/items/${cartItemAId}`,
      { method: 'DELETE', cookie: custBSess.cookie },
    );
    assert.equal(idorCartDel.status, 404, 'IDOR: Customer B must not touch Customer A cart');
    console.log('✓ 5. Cross-user IDOR isolation across orders, addresses, and cart verified');

    // 6. Concurrent stock race test (1 unit left, 2 customers checkout simultaneously)
    await apiJson(baseUrl, '/api/cart/items', {
      method: 'POST',
      cookie: custASess.cookie,
      body: { productId: testProductId, quantity: 1 },
    });
    await apiJson(baseUrl, '/api/cart/items', {
      method: 'POST',
      cookie: custBSess.cookie,
      body: { productId: testProductId, quantity: 1 },
    });

    const codPayload = (email: string) => ({
      contactEmail: email,
      shippingAddress: {
        fullName: 'Race Buyer',
        phone: '9876543211',
        line1: '10 Silk Bazaar Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        postalCode: '600001',
      },
      paymentMethod: 'COD' as const,
    });

    const [raceA, raceB] = await Promise.all([
      apiJson<{ order?: { id: string } }>(baseUrl, '/api/orders', {
        method: 'POST',
        cookie: custASess.cookie,
        body: codPayload(customerA.email),
      }),
      apiJson<{ order?: { id: string } }>(baseUrl, '/api/orders', {
        method: 'POST',
        cookie: custBSess.cookie,
        body: codPayload(customerB.email),
      }),
    ]);

    const raceStatuses = [raceA.status, raceB.status].sort();
    assert.deepEqual(
      raceStatuses,
      [201, 409],
      `Expected one 201 and one 409 in concurrent stock race, got ${raceStatuses.join(', ')}`,
    );

    const winnerOrderId = raceA.status === 201 ? raceA.data.order!.id : raceB.data.order!.id;
    createdOrderIds.push(winnerOrderId);

    const stockAfterRace = await prisma.product.findUniqueOrThrow({
      where: { id: testProductId },
      select: { stockCount: true },
    });
    assert.equal(stockAfterRace.stockCount, 0, 'Stock must reach 0 without negative oversell');
    console.log('✓ 6. Concurrent stock race check passed (one 201, one 409, zero oversell)');

    // 7. Admin verification, tracking, cancellation stock restoration & reopen guard
    const verifyRes = await apiJson<{
      order: {
        paymentStatus: string;
        status: string;
        verifiedByAdmin: { email: string } | null;
      };
    }>(baseUrl, `/api/admin/orders/${orderARes.data.order.id}`, {
      method: 'PATCH',
      cookie: adminSess.cookie,
      body: {
        paymentStatus: 'VERIFIED',
        status: 'DISPATCHED',
        trackingCarrier: 'BlueDart Heritage',
        trackingNumber: `BD${suffix}`,
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.order.paymentStatus, 'VERIFIED');
    assert.equal(verifyRes.data.order.status, 'DISPATCHED');
    assert.equal(verifyRes.data.order.verifiedByAdmin?.email, adminUser.email);

    const cancelRaceWinner = await apiJson(
      baseUrl,
      `/api/admin/orders/${winnerOrderId}`,
      {
        method: 'PATCH',
        cookie: adminSess.cookie,
        body: { status: 'CANCELLED', paymentNotes: 'Test cancellation stock restore' },
      },
    );
    assert.equal(cancelRaceWinner.status, 200);

    const stockAfterCancel = await prisma.product.findUniqueOrThrow({
      where: { id: testProductId },
      select: { stockCount: true },
    });
    assert.equal(stockAfterCancel.stockCount, 1, 'Cancellation must restore stock atomically');

    const reopenAttempt = await apiJson(
      baseUrl,
      `/api/admin/orders/${winnerOrderId}`,
      {
        method: 'PATCH',
        cookie: adminSess.cookie,
        body: { status: 'CONFIRMED' },
      },
    );
    assert.equal(reopenAttempt.status, 409, 'Cancelled order cannot be reopened');

    const customerCheckOrder = await apiJson<{
      order: { paymentStatus: string; status: string; trackingCarrier: string | null };
    }>(baseUrl, `/api/orders/${orderARes.data.order.orderNumber}`, {
      cookie: custASess.cookie,
    });
    assert.equal(customerCheckOrder.status, 200);
    assert.equal(customerCheckOrder.data.order.paymentStatus, 'VERIFIED');
    assert.equal(customerCheckOrder.data.order.trackingCarrier, 'BlueDart Heritage');
    console.log('✓ 7. Admin payment verification, dispatch, cancellation stock restore & customer sync verified');

    console.log('\nALL PHASE 7 BACKEND & SECURITY TESTS PASSED!');
  } finally {
    // Cleanup synthetic test records cleanly
    if (createdOrderIds.length > 0) {
      await prisma.orderItem.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    const testUserIds = [
      adminUserId,
      customerAId,
      customerBId,
      disabledCustomerId,
    ].filter(Boolean);
    if (testUserIds.length > 0) {
      await prisma.cartItem.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.wishlistItem.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.address.deleteMany({ where: { userId: { in: testUserIds } } });
    }
    if (testProductId) {
      await prisma.productImage.deleteMany({ where: { productId: testProductId } });
      await prisma.product.deleteMany({ where: { id: testProductId } });
    }
    if (testCategoryId) {
      await prisma.category.deleteMany({ where: { id: testCategoryId } });
    }
    if (testUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
    }
    await prisma.newsletterSubscriber.deleteMany({
      where: { email: testNewsletterEmail },
    });
    for (const sid of createdSessionIds) {
      await prisma.$executeRaw`DELETE FROM "session" WHERE "sid" = ${sid}`;
    }

    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

main().catch((err) => {
  console.error('\nPHASE 7 TEST FAILED:', err);
  process.exit(1);
});
