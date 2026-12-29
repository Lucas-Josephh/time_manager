import type { PaginationMetaDto, PaginationQueryDto } from './pagination.dto';

// `take` is undefined when every result is requested.
type PageRange = { skip: number; take?: number };

/**
 * Paginate the results of a query based on the provided pagination parameters.
 *
 * @param query
 * @param read
 * @param options
 * @param options.all - Return every result on a single page; `page` and `limit` are ignored.
 */
export async function paginate<T>(
  query: PaginationQueryDto,
  read: (range: PageRange) => Promise<[T[], number]>,
  { all = false }: { all?: boolean } = {},
): Promise<{ items: T[]; meta: PaginationMetaDto }> {
  if (all) {
    const [items, total] = await read({ skip: 0 });
    return {
      items,
      meta: {
        total,
        page: 1,
        limit: Math.max(total, 1),
        totalPages: total > 0 ? 1 : 0,
      },
    };
  }

  const { page = 1, limit = 10 } = query;
  const [items, total] = await read({ skip: (page - 1) * limit, take: limit });
  return {
    items,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}
