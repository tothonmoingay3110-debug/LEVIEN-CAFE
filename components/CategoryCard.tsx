import Link from "next/link";
import styles from './CategoryCard.module.css';

type CategoryCardProps = { name: string; icon: string; caption: string };

export function CategoryCard({ name, icon, caption }: CategoryCardProps) {
  return (
    <Link className="categoryCard" href={`/menu?category=${encodeURIComponent(name)}`}>
      <span className="categoryIcon" aria-hidden="true">{icon}</span>
      <span className={styles.copy}><strong>{name}</strong><small>{caption}</small></span>
      <span className="categoryArrow">→</span>
    </Link>
  );
}
