/**
 * GULF POS - Settings > Online ordering (public order page and relay).
 * Management endpoints require settings permission. The token is write-only.
 */
import { Router, Request, Response } from 'express';
import { requirePermission } from '../services/authorization';
import { getGatewayConfigView, saveGatewayConfig, publishMenu, testGateway, gatewayCycle } from '../services/order-gateway';

const router = Router();

router.get('/order-gateway', requirePermission('settings.view'), (_req: Request, res: Response) => {
  res.json(getGatewayConfigView());
});

router.put('/order-gateway', requirePermission('settings.manage'), (req: Request, res: Response) => {
  const b = req.body || {};
  const out = saveGatewayConfig({
    enabled: typeof b.enabled === 'boolean' ? b.enabled : undefined,
    baseUrl: typeof b.baseUrl === 'string' ? b.baseUrl : undefined,
    storeId: typeof b.storeId === 'string' ? b.storeId : undefined,
    token: typeof b.token === 'string' && b.token ? b.token : undefined,
    acceptingOrders: typeof b.acceptingOrders === 'boolean' ? b.acceptingOrders : undefined,
    pickupEnabled: typeof b.pickupEnabled === 'boolean' ? b.pickupEnabled : undefined,
    deliveryEnabled: typeof b.deliveryEnabled === 'boolean' ? b.deliveryEnabled : undefined,
    deliveryFee: typeof b.deliveryFee === 'number' ? b.deliveryFee : undefined,
    taxRate: typeof b.taxRate === 'number' ? b.taxRate : undefined,
    minOrder: typeof b.minOrder === 'number' ? b.minOrder : undefined,
    restaurantName: typeof b.restaurantName === 'string' ? b.restaurantName : undefined,
  });
  if (!out.ok) return res.status(400).json(out);
  res.json({ ...out, config: getGatewayConfigView() });
});

router.post('/order-gateway/test', requirePermission('settings.manage'), async (_req: Request, res: Response) => {
  res.json(await testGateway());
});

router.post('/order-gateway/publish-menu', requirePermission('settings.manage'), async (_req: Request, res: Response) => {
  res.json(await publishMenu());
});

router.post('/order-gateway/sync', requirePermission('settings.manage'), async (_req: Request, res: Response) => {
  await gatewayCycle();
  res.json(getGatewayConfigView());
});

export { router as orderGatewayRoutes };
