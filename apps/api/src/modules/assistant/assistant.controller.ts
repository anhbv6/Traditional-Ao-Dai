import { type Request, type Response, type NextFunction } from 'express'
import { sendSuccess } from '../../core/http/response'
import { type CustomerAssistantChatBody } from './assistant.schema'
import * as assistantService from './assistant.service'

/**
 * Controller: nhận câu hỏi của khách hàng và trả câu trả lời từ Trợ lý AI Thiên Canh
 */
export async function chat(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await assistantService.chatWithCustomerAssistant(req.body as CustomerAssistantChatBody)
    return sendSuccess(res, {
      statusCode: 200,
      message: 'ASSISTANT_REPLY_SUCCESS',
      data,
    })
  } catch (error) {
    return next(error)
  }
}
