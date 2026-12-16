import { Heart } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { formatInr } from '../../lib/format';
import { Product } from '../../types/store';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { user } = useAuth();
  const { wishlistIds, toggleWishlist } = useCart();
  const navigate = useNavigate();

  const isSaved = wishlistIds.has(product.id);
  const imageUrl = product.images[0]?.url ?? '/images/saree-maroon-kumud.png';

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate(`/sign-in?next=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    await toggleWishlist(product.id);
  };

  return (
    <article className="group">
      <div className="relative aspect-[280/335] w-full overflow-hidden bg-beige-surface">
        <Link to={`/product/${product.slug}`} className="block size-full">
          <img
            src={imageUrl}
            alt={product.title}
            width={280}
            height={335}
            loading="lazy"
          className="size-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        </Link>

        {product.stockCount === 0 ? (
          <span className="pointer-events-none absolute top-3 left-3 bg-ink/85 px-2.5 py-1 text-[9px] font-semibold tracking-[0.16em] text-ivory uppercase">
            SOLD OUT
          </span>
        ) : (
          product.badge && (
            <span className="pointer-events-none absolute top-3 left-3 border border-gold/50 bg-ivory/95 px-2.5 py-1 text-[9px] font-semibold tracking-[0.16em] text-maroon uppercase backdrop-blur-xs">
              {product.badge}
            </span>
          )
        )}

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={
            isSaved
              ? `Remove ${product.title} from wishlist`
              : `Save ${product.title} to wishlist`
          }
          aria-pressed={isSaved}
          className={`absolute top-3 right-3 inline-flex size-8 cursor-pointer items-center justify-center rounded-full backdrop-blur-xs transition-all duration-200 active:scale-90 ${
            isSaved
              ? 'bg-maroon text-white scale-105'
              : 'bg-ink/20 text-white hover:bg-maroon'
          }`}
        >
          <Heart
            size={15}
            strokeWidth={1.6}
            className={isSaved ? 'fill-current' : ''}
          />
        </button>
      </div>

      <Link to={`/product/${product.slug}`} className="mt-3.5 block">
        <h3 className="font-serif text-[17px] font-semibold text-ink md:text-[19px]">
          {product.title}
        </h3>
        <p className="mt-1 text-[9px] font-medium tracking-[0.16em] text-muted uppercase">
          {product.subtitle}
        </p>
        <p className="mt-2 text-[12px] font-medium text-maroon">
          {formatInr(product.priceInr)}
        </p>
      </Link>
    </article>
  );
}
