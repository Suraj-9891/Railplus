import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

let configured = false;

export const getCloudinary = () => {
  if (!configured && env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret,
    });
    configured = true;
  }
  return { cloudinary, isConfigured: configured };
};
