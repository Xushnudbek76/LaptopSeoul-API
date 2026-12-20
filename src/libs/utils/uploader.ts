import path from "path";
import fs from "fs";
import multer, { StorageEngine } from "multer";
import { v4 } from "uuid";
import { v2 as cloudinary, UploadApiResponse } from "cloudinary";

/**
 * Image uploads.
 *
 * - With CLOUDINARY_URL set (cloudinary://<key>:<secret>@<cloud>), images go to
 *   Cloudinary and `file.path` is the image's https URL. Use this on Heroku:
 *   its disk is wiped on every restart and deploy.
 * - Without it, images are saved under ./uploads/<address>/ as before and
 *   `file.path` is the relative path (served at /uploads).
 *
 * Controllers store `file.path` either way, and the frontend shows both
 * relative paths and full URLs.
 */
const CLOUDINARY_FOLDER = process.env.CLOUDINARY_FOLDER || "laptopseoul";

function getLocalStorage(address: string): StorageEngine {
  return multer.diskStorage({
    destination: function (req, file, cb) {
      const relativeUploadPath = path.join("uploads", address);
      const absoluteUploadPath = path.join(process.cwd(), relativeUploadPath);
      fs.mkdirSync(absoluteUploadPath, { recursive: true });
      cb(null, relativeUploadPath);
    },
    filename: function (req, file, cb) {
      const extension = path.parse(file.originalname).ext;
      const random_name = v4() + extension;
      cb(null, random_name);
    },
  });
}

function getCloudinaryStorage(address: string): StorageEngine {
  // The SDK reads CLOUDINARY_URL from the environment.
  cloudinary.config({ secure: true });
  return {
    _handleFile(req, file, cb) {
      const upload = cloudinary.uploader.upload_stream(
        {
          folder: `${CLOUDINARY_FOLDER}/${address}`,
          public_id: v4(),
          resource_type: "image",
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result) return cb(error ?? new Error("Cloudinary upload failed"));
          cb(null, {
            path: result.secure_url,
            filename: result.public_id,
            size: result.bytes,
          });
        },
      );
      file.stream.pipe(upload);
    },
    _removeFile(req, file, cb) {
      if (!file.filename) return cb(null);
      cloudinary.uploader
        .destroy(file.filename)
        .then(() => cb(null))
        .catch((error) => cb(error));
    },
  };
}

export const usesCloudinary = () => Boolean(process.env.CLOUDINARY_URL);

const makeUploader = (address: string) => {
  const storage = usesCloudinary() ? getCloudinaryStorage(address) : getLocalStorage(address);
  return multer({ storage });
};

export default makeUploader;
