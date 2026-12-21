const test = require('node:test')
const assert = require('node:assert/strict')
const { BASE_FOLDER, assetInfo, uploadMissingFiles } = require('../scripts/upload-images-to-cloudinary')

test('assetInfo maps local relative paths to Cloudinary ids and resource types', () => {
  assert.deepEqual(assetInfo('gallery/rabbit.webp'), {
    publicId: `${BASE_FOLDER}/gallery/rabbit`,
    resourceType: 'image',
  })
  assert.deepEqual(assetInfo('gallery/clip.mp4'), {
    publicId: `${BASE_FOLDER}/gallery/clip`,
    resourceType: 'video',
  })
})

test('uploadMissingFiles paginates inventory and uploads only sorted new assets', async () => {
  const resourceRequests = []
  const uploads = []
  const client = {
    api: {
      resources: async (options) => {
        resourceRequests.push(options)
        if (options.resource_type === 'image' && !options.next_cursor) {
          return {
            resources: [{ public_id: `${BASE_FOLDER}/already-there` }],
            next_cursor: 'image-page-2',
          }
        }
        if (options.resource_type === 'image') {
          return { resources: [{ public_id: `${BASE_FOLDER}/nested/also-there` }] }
        }
        return { resources: [{ public_id: `${BASE_FOLDER}/video-there` }] }
      },
    },
    uploader: {
      upload: async (full, options) => uploads.push({ full, options }),
    },
  }
  const logs = []
  const files = [
    { full: 'z.jpg', rel: 'z.jpg' },
    { full: 'already.webp', rel: 'already-there.webp' },
    { full: 'clip.mp4', rel: 'clip.mp4' },
    { full: 'nested/also.webp', rel: 'nested/also-there.webp' },
    { full: 'video.mp4', rel: 'video-there.mp4' },
  ]

  const result = await uploadMissingFiles(files, client, (message) => logs.push(message))

  assert.deepEqual(result, { uploaded: 2, skipped: 3, failed: 0 })
  assert.deepEqual(uploads.map(({ full }) => full), ['clip.mp4', 'z.jpg'])
  assert.ok(uploads.every(({ options }) => options.overwrite === false))
  assert.equal(resourceRequests.filter(({ resource_type }) => resource_type === 'image').length, 2)
  assert.ok(logs.some((message) => message.includes('déjà présent, ignoré')))
})
