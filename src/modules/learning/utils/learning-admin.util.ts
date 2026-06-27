import { ConflictException } from '@nestjs/common';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';

export interface SortFieldMap {
  [key: string]: string;
}

export function applySort<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  sortBy: string | undefined,
  sortOrder: 'ASC' | 'DESC' | 'asc' | 'desc' | undefined,
  allowedSorts: SortFieldMap,
  defaultSortBy: string,
  defaultSortOrder: 'ASC' | 'DESC' = 'DESC',
) {
  const key = sortBy && allowedSorts[sortBy] ? sortBy : defaultSortBy;
  const column = allowedSorts[key] ?? allowedSorts[defaultSortBy];
  const order =
    (sortOrder?.toUpperCase() as 'ASC' | 'DESC') ?? defaultSortOrder;
  qb.orderBy(column, order);
}

export function assertFreshUpdate(
  currentUpdatedAt: Date,
  expectedUpdatedAt?: string,
) {
  if (!expectedUpdatedAt) return;

  if (
    currentUpdatedAt.toISOString() !== new Date(expectedUpdatedAt).toISOString()
  ) {
    throw new ConflictException('Dữ liệu đã được cập nhật bởi người khác');
  }
}

export function omitKeys<T extends object, K extends keyof T>(
  value: T,
  keys: K[],
): Omit<T, K> {
  const next = { ...value };
  for (const key of keys) {
    delete next[key];
  }
  return next;
}

export function stripUndefined<T extends object>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as Partial<T>;
}
