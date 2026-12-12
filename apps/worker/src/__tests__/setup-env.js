process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/dataleak_radar_test';
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.UPLOAD_TEMP_DIR = './tmp/test-uploads';
process.env.HMAC_KEY = 'test-finding-hmac-key-minimum-32-characters-long-123';
process.env.ENCRYPTION_MASTER_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.GITHUB_API_BASE_URL = 'https://api.github.com';
process.env.GITHUB_MAX_FILES_PER_SCAN = '200';
process.env.GITHUB_MAX_FILE_BYTES = '262144';
process.env.MAX_UNCOMPRESSED_SIZE_MB = '10';
process.env.MAX_PARSED_CHARS = '5000000';
process.env.WORKER_CONCURRENCY = '2';
