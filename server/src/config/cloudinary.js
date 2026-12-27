import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = {
    _handleFile(_req, file, callback) {
        const uploadStream = cloudinary.uploader.upload_stream(
            { folder: 'trusttrade', resource_type: 'image', allowed_formats: ['jpg', 'jpeg', 'png', 'webp'], transformation: [{ width: 1000, crop: 'limit' }] },
            (error, result) => {
                if (error) return callback(error);
                callback(null, { path: result.secure_url, filename: result.public_id, publicId: result.public_id, size: result.bytes });
            }
        );
        file.stream.pipe(uploadStream);
    },
    _removeFile(_req, file, callback) {
        cloudinary.uploader.destroy(file.filename, callback);
    },
};

export const upload = multer({ storage,limits:{fileSize:5*1024*1024} });
export default cloudinary;
