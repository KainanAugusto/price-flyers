import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'products' })
@Index('products_canonical_key_unique', ['canonicalKey'], { unique: true })
export class ProductEntity {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ name: 'normalized_name', type: 'text' })
  normalizedName!: string;

  @Column({ type: 'text', nullable: true })
  brand!: string | null;

  @Column({ name: 'normalized_brand', type: 'text', nullable: true })
  normalizedBrand!: string | null;

  @Column({ type: 'text', nullable: true })
  variant!: string | null;

  @Column({ name: 'normalized_variant', type: 'text', nullable: true })
  normalizedVariant!: string | null;

  @Column({
    name: 'package_quantity',
    type: 'numeric',
    precision: 12,
    scale: 3,
    nullable: true,
  })
  packageQuantity!: string | null;

  @Column({ name: 'package_unit', type: 'text', nullable: true })
  packageUnit!: 'g' | 'ml' | 'un' | null;

  @Column({ name: 'package_type', type: 'text', default: 'unknown' })
  packageType!: 'package' | 'bulk' | 'unknown';

  @Column({ name: 'canonical_key', type: 'text' })
  canonicalKey!: string;

  @Column({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt!: Date;

  @Column({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updatedAt!: Date;
}
