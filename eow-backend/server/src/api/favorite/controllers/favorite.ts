/**
 * favorite controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::favorite.favorite', ({ strapi }) => ({
  // 1. Only return the logged-in user's own favorites
  async find(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to view favorites.');
    }

    const favorites = await strapi.documents('api::favorite.favorite').findMany({
      filters: {
        user: {
          documentId: { $eq: user.documentId },
        },
      },
      populate: {
        article: {
          fields: ['documentId', 'title', 'slug', 'location', 'price', 'duration'],
          populate: { image: { fields: ['url'] } },
        },
        blog: {
          populate: '*',
        },
      } as any,
      sort: 'createdAt:desc',
    });

    return { data: favorites };
  },

  // 2. Create directly via Document Service so REST body sanitizer doesn't reject "user"
  async create(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to add a favorite.');
    }

    const { article, blog } = ctx.request.body?.data || {};

    if ((!article && !blog) || (article && blog)) {
      return ctx.badRequest('Provide either an article or a blog documentId.');
    }

    // Prevent duplicate bookmark entries for the same user & item
    const existing = await strapi.documents('api::favorite.favorite').findMany({
      filters: {
        user: { documentId: { $eq: user.documentId } },
        ...(article ? { article: { documentId: { $eq: article } } } : {}),
        ...(blog ? { blog: { documentId: { $eq: blog } } } : {}),
      },
    });

    if (existing.length > 0) {
      return { data: existing[0] };
    }

    // Create directly with Document Service (bypasses REST body key sanitization)
    const created = await strapi.documents('api::favorite.favorite').create({
      data: {
        user: user.documentId,
        ...(article ? { article } : {}),
        ...(blog ? { blog } : {}),
      } as any,
    });

    return { data: created };
  },

  // 3. Verify ownership before allowing deletion
  async delete(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to remove a favorite.');
    }

    const { id } = ctx.params; // documentId in Strapi v5

    const favorite = await strapi.documents('api::favorite.favorite').findOne({
      documentId: id,
      populate: ['user'],
    });

    if (!favorite) {
      return ctx.notFound('Favorite not found.');
    }

    if (favorite.user?.documentId !== user.documentId) {
      return ctx.forbidden('You are not allowed to remove another user’s favorite.');
    }

    await strapi.documents('api::favorite.favorite').delete({
      documentId: id,
    });

    return { data: { documentId: id } };
  },
}));
