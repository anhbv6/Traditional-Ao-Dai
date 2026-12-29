import { Router } from 'express'
import authRouter from './modules/auth/auth.routes'
import otpRouter from './modules/otp/otp.routes'
import userRouter from './modules/user/user.routes'
import uploadRouter from './modules/upload/upload.routes'
import ordersRouter from './modules/orders/orders.routes'
import materialsRouter from './modules/materials/materials.routes'
import cmsRouter from './modules/cms/cms.routes'
import assistantRouter from './modules/assistant/assistant.routes'
import chatRouter from './modules/chat/chat.routes'
import productsRouter from './modules/products/products.routes'
import searchRouter from './modules/search/search.routes'

const router = Router()

// Mount modules under their prefixes
router.use('/auth/otp', otpRouter)
router.use('/auth', authRouter)
router.use('/user', userRouter)
router.use('/upload', uploadRouter)
router.use('/orders', ordersRouter)
router.use('/materials', materialsRouter)
router.use('/cms', cmsRouter)
router.use('/assistant', assistantRouter)
router.use('/chat', chatRouter)

router.use('/products', productsRouter)
router.use('/search', searchRouter)

export default router
