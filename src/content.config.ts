import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string().optional(),
    tags: z.array(z.string()).default([]),
    author: z.string().default('theo'),
    draft: z.boolean().default(false),
    pinned: z.boolean().default(false),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { posts };
