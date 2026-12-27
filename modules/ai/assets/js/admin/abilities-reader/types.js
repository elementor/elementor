import { z } from 'zod';

export const WP_ABILITIES_API_NAMESPACE = '/wp-abilities/v1';

export const UNCATEGORIZED_ABILITY_CATEGORY = 'uncategorized';

export const ABILITY_NAME_PATTERN = /^[a-z0-9-]+\/[a-z0-9-]+$/;

export const WpAbilityAnnotationsSchema = z
	.object( {
		readonly: z.boolean().nullish(),
		destructive: z.boolean().nullish(),
		idempotent: z.boolean().nullish(),
		instructions: z.string().optional(),
		audience: z.array( z.enum( [ 'user', 'assistant' ] ) ).optional(),
		lastModified: z.string().optional(),
		priority: z.number().optional(),
	} )
	.partial();

export const WpAbilityMcpMetaSchema = z
	.object( {
		public: z.boolean().optional(),
		type: z.enum( [ 'tool', 'resource', 'prompt' ] ).optional(),
		uri: z.string().nullish(),
	} )
	.partial();

export const WpAbilityMetaSchema = z
	.object( {
		annotations: WpAbilityAnnotationsSchema.optional(),
		uri: z.string().optional(),
		mcp: WpAbilityMcpMetaSchema.optional(),
	} )
	.passthrough();

export const WpAbilitySchema = z
	.object( {
		name: z.string(),
		label: z.string().optional(),
		description: z.string().optional(),
		category: z.string().optional(),
		input_schema: z.unknown().optional(),
		output_schema: z.unknown().optional(),
		meta: WpAbilityMetaSchema.optional(),
	} )
	.passthrough();

export const WpAbilityCategorySchema = z
	.object( {
		slug: z.string(),
		label: z.string().optional(),
		description: z.string().optional(),
		meta: z.union( [ z.record( z.unknown() ), z.array( z.unknown() ) ] ).optional(),
	} )
	.passthrough();
