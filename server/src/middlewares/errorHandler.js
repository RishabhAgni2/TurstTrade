import logger from '../utils/logger.js';

export const notFound = (req,res, next)=>{
    const err = new Error(`Route not found:${req.originalUrl}`);
    err.statusCode = 404;
    next(err);
};

export const globalErrorHandler = (err,req,res,next)=>{
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';
      //mongoose duplicate key
    if(err.code===11000){
        statusCode = 400;
        const field = Object.keys(err.keyValue)[0];
        message = `${field} already exists`;
    }
    // Mongoose validation error
    if(err.name === 'ValidationError'){
        statusCode = 400;
        message = Object.values(err.errors).map(e => e.message).join(', ');
    }
    if(err.name === 'CastError'){
        statusCode = 400;
        message = 'Invalid resource ID.';
    }
    if(err instanceof SyntaxError && err.status === 400){
        statusCode = 400;
        message = 'Request body contains invalid JSON.';
    }
    //jwt errors
    if(err.name==='JsonWebTokenError'){statusCode = 401;message='Invalid token.';}
    if(err.name==='TokenExpiredError'){statusCode = 401;message='Token expired';}

    const context = `${req.method} ${req.originalUrl.split('?')[0]} -> ${statusCode}: ${message}`;
    if (statusCode >= 500) logger.error(`${context}\n${err.stack}`);
    else logger.warn(context);

    const publicMessage = statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'Something went wrong on our side. Please try again.'
        : message;
    res.status(statusCode).json({
        success:false,
        message: publicMessage,
        ...(process.env.NODE_ENV==='development'&&{stack:err.stack}),
    });
};
