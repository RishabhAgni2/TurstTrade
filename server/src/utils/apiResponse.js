import logger from './logger.js';

export const successResponse = (res,statusCode=200,message='success',data = {})=>
    res.status(statusCode).json({success: true, message, data});

export const errorResponse = (res,statusCode=500, message='Something went wrong') => {
    const req = res.req;
    const context = `${req?.method || 'API'} ${req?.originalUrl?.split('?')[0] || ''} -> ${statusCode}: ${message}`;
    if (statusCode >= 500) logger.error(context);
    else logger.warn(context);
    return res.status(statusCode).json({success: false,message});
};
