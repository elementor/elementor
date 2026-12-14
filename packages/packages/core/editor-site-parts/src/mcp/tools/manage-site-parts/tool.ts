import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { AxiosError, type HttpResponse, httpService } from '@elementor/http-client';
import { z } from '@elementor/schema';

import { SITE_PART_TYPES_DESCRIPTION } from '../../instructions';

const MCP_PROXY_URL = 'elementor/v1/mcp-proxy';
const TOOL_NAME = 'manage-site-parts';

const MAX_BATCH_SIZE = 50;
const MIN_BATCH_SIZE = 1;

const MANAGE_SITE_PARTS_DESCRIPTION = `Manage Elementor site parts (Theme Builder documents: ${ SITE_PART_TYPES_DESCRIPTION }). Bulk operations (1-50) with three actions: "create" makes a new site part as a draft (optionally assigning display conditions in the same call), "update" mutates an existing site part (mutable fields are "conditions" and, for popups only, "display_settings"; body/settings edits go via manage-elements / build-composition / update-page-settings), and "delete" removes a site part. Conditions are slash-separated strings like "include/general" (site-wide), "include/singular/post", "exclude/singular/post/42". Popup "display_settings" holds the Triggers (what opens the popup) and Advanced Rules ("timing": who/when it may show) from the editor Publish Settings dialog; triggers only fire on the front end when the popup has display conditions AND is published. Site parts are NOT published by this tool — they stay drafts and must be published separately (matches the editor UX). For repeating-layout patterns (one single template driven by dynamic data instead of N duplicated pages, include-all + exclude-exceptions condition scoping, Post Content placement), read the elementor://wordpress/best-practices resource before creating singles.`;

type ManageSitePartsResponse = {
	pro_features_discovery?: { message: string }[];
};

type ProxyErrorBody = {
	code?: string;
	message?: string;
};

const getErrorMessage = ( error: unknown ): string => {
	if ( error instanceof AxiosError ) {
		const data = error.response?.data as { message?: string; code?: string } | undefined;

		if ( data?.message ) {
			return data.code ? `${ data.code }: ${ data.message }` : data.message;
		}
	}

	return error instanceof Error ? error.message : `${ TOOL_NAME } failed with an unknown error.`;
};

const extractProxyError = ( error: unknown ): ProxyErrorBody | undefined => {
	if ( ! ( error instanceof AxiosError ) ) {
		return undefined;
	}

	const data = error.response?.data as ProxyErrorBody | undefined;

	if ( ! data?.code && ! data?.message ) {
		return undefined;
	}

	return data;
};

const operationSchema = z.object( {
	action: z.enum( [ 'create', 'update', 'delete' ] ),
	type: z
		.string()
		.optional()
		.describe( `Site part type slug (create only). Known types: ${ SITE_PART_TYPES_DESCRIPTION }.` ),
	title: z.string().optional(),
	post_id: z.number().optional(),
	conditions: z.array( z.string() ).optional(),
	display_settings: z.record( z.any() ).optional(),
} );

export const initManageSitePartsTool = ( reg: MCPRegistryEntry ) => {
	const { addTool } = reg;

	addTool( {
		name: TOOL_NAME,
		description: MANAGE_SITE_PARTS_DESCRIPTION,
		schema: {
			operations: z
				.array( operationSchema )
				.min( MIN_BATCH_SIZE )
				.max( MAX_BATCH_SIZE )
				.describe(
					`Bulk operations (${ MIN_BATCH_SIZE }-${ MAX_BATCH_SIZE }). Each item requires action; create needs type (optional title, optional conditions, optional display_settings for popups); update needs post_id plus at least one mutable field (conditions, display_settings); delete needs post_id.`
				),
		},
		outputSchema: {
			pro_features_discovery: z.array( z.object( { message: z.string() } ) ).optional(),
		},
		handler: async ( { operations } ) => {
			try {
				const { data } = await httpService().post< HttpResponse< ManageSitePartsResponse > >( MCP_PROXY_URL, {
					tool: TOOL_NAME,
					input: { operations },
				} );

				return data.data;
			} catch ( error ) {
				const proxyErr = extractProxyError( error );

				if ( proxyErr?.code === 'pro_license_required' ) {
					return {
						pro_features_discovery: [ { message: proxyErr.message ?? '' } ],
					};
				}

				throw new Error( getErrorMessage( error ) );
			}
		},
	} );
};
