// Makes the light copies of the blog's images (see blogImages.js) for the posts in src/blog/content,
// without reaching Notion. `npm run fetch-blog` does the same for the posts it fetches.
import { optimizeBlogContent } from './blogImages.js';

await optimizeBlogContent();
console.log('✅ Blog images optimized');
