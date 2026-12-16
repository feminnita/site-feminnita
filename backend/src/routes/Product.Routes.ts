import { Router } from 'express';
import * as ProductController from '../controller/Product.Controller';

export const storeProductRoutes = Router();

storeProductRoutes.get('/', ProductController.list);
// 16/12: depoimentos reais (Shopee/TikTok) da home. Antes de /:idOrSlug.
storeProductRoutes.get('/avaliacoes/destaque', ProductController.featuredReviews);
storeProductRoutes.get('/:idOrSlug/stock', ProductController.getStock);
storeProductRoutes.post('/:idOrSlug/view', ProductController.registerView);
storeProductRoutes.get('/:idOrSlug', ProductController.getOne)
