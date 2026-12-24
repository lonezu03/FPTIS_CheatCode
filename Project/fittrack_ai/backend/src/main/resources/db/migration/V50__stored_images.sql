-- Uploaded catalog images used to live inside foods/exercises/lunch_menu_items, so every
-- list, diary or workout query dragged megabytes of base64 along. They now live in their
-- own content-addressed table; the catalog rows keep only a short 'stored:<sha256>' reference.
CREATE TABLE stored_images (
    id varchar(80) PRIMARY KEY,
    data_uri text NOT NULL,
    created_at timestamp(6) NOT NULL
);

INSERT INTO stored_images (id, data_uri, created_at)
SELECT 'stored:' || encode(sha256(convert_to(source.image_url, 'UTF8')), 'hex'), source.image_url, now()
FROM (
    SELECT image_url FROM foods WHERE image_url LIKE 'data:image/%'
    UNION
    SELECT image_url FROM exercises WHERE image_url LIKE 'data:image/%'
    UNION
    SELECT image_url FROM lunch_menu_items WHERE image_url LIKE 'data:image/%'
) source;

UPDATE foods SET image_url = 'stored:' || encode(sha256(convert_to(image_url, 'UTF8')), 'hex')
WHERE image_url LIKE 'data:image/%';
UPDATE exercises SET image_url = 'stored:' || encode(sha256(convert_to(image_url, 'UTF8')), 'hex')
WHERE image_url LIKE 'data:image/%';
UPDATE lunch_menu_items SET image_url = 'stored:' || encode(sha256(convert_to(image_url, 'UTF8')), 'hex')
WHERE image_url LIKE 'data:image/%';
