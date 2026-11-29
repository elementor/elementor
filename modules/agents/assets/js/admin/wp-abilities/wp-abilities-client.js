import { callWpApi } from './rest-client';
import {
	resolveAbilityMcpType,
	resolveAbilityUri,
} from './ability-registration/ability-mcp-type';
import {
	ABILITY_NAME_PATTERN,
	WP_ABILITIES_API_NAMESPACE,
	WpAbilityCategorySchema,
	WpAbilitySchema,
} from './types';
import { createLogger } from './logger';

const logger = createLogger();
const NOT_SUPPORTED_HINTS = [ 'rest_no_route', 'no route was found' ];
const ABILITY_NOT_FOUND_HINTS = [ 'rest_ability_not_found', 'ability_not_found' ];
const PERMISSION_HINTS = [ 'ability_invalid_permissions', 'rest_forbidden' ];

export class WpAbilitiesNotSupportedError extends Error {
	constructor( message = 'WordPress Abilities API is not available on this site (requires WordPress 6.9+ and a plugin that registers abilities).' ) {
		super( message );
		this.name = 'WpAbilitiesNotSupportedError';
	}
}

export class WpAbilityPermissionError extends Error {
	constructor( abilityName ) {
		super( `The current WordPress user does not have permission to use ability "${ abilityName }". Inform the user that they need elevated WordPress permissions to run this action.` );
		this.name = 'WpAbilityPermissionError';
	}
}

export class WpAbilityNotFoundError extends Error {
	constructor( abilityName ) {
		super( `WordPress ability "${ abilityName }" was not found on this site. Check registered tools on the wp-abilities-* MCP servers for this site.` );
		this.name = 'WpAbilityNotFoundError';
	}
}

export function isExpectedAbilityRegistrationError( error ) {
	return error instanceof WpAbilitiesNotSupportedError ||
		error instanceof WpAbilityNotFoundError ||
		error instanceof WpAbilityPermissionError ||
		( error instanceof Error && /confirmationMessage/i.test( error.message ) );
}

export function splitAbilityName( name ) {
	if ( ! ABILITY_NAME_PATTERN.test( name ) ) {
		throw new Error( `Invalid ability name "${ name }": must match pattern "namespace/ability-name" using only lowercase letters, digits and dashes.` );
	}
	const [ namespace, ability ] = name.split( '/' );
	return { namespace, ability };
}

function isNotSupportedError( error ) {
	if ( ! ( error instanceof Error ) ) {
		return false;
	}
	const message = error.message.toLowerCase();
	return message.includes( '404' ) && NOT_SUPPORTED_HINTS.some( ( hint ) => message.includes( hint ) );
}

function isAbilityNotFoundError( error ) {
	if ( ! ( error instanceof Error ) ) {
		return false;
	}
	const message = error.message.toLowerCase();
	return message.includes( '404' ) && ABILITY_NOT_FOUND_HINTS.some( ( hint ) => message.includes( hint ) );
}

function isPermissionError( error ) {
	if ( ! ( error instanceof Error ) ) {
		return false;
	}
	const message = error.message.toLowerCase();
	return message.includes( '403' ) ||
		message.includes( '401' ) ||
		PERMISSION_HINTS.some( ( hint ) => message.includes( hint ) );
}

function readOptionalString( value ) {
	return 'string' === typeof value && value.trim().length > 0 ? value.trim() : undefined;
}

function readMetaVersion( meta ) {
	if ( ! meta || typeof meta !== 'object' || Array.isArray( meta ) ) {
		return undefined;
	}

	return readOptionalString( meta.version );
}

function readAbilityVersion( ability ) {
	return readOptionalString( ability.version ?? readMetaVersion( ability.meta ) );
}

export function parseAbility( ability ) {
	const version = readAbilityVersion( ability );

	return {
		name: ability.name,
		label: ability.label ?? ability.name,
		description: ability.description ?? '',
		category: ability.category ?? '',
		mcpType: resolveAbilityMcpType( ability.meta ),
		uri: resolveAbilityUri( ability.meta ),
		annotations: ability.meta?.annotations ?? {},
		inputSchema: ability.input_schema,
		outputSchema: ability.output_schema,
		...( version ? { version } : {} ),
	};
}

function readCategoryVersion( meta ) {
	return readMetaVersion( meta );
}

export function parseAbilityCategory( category ) {
	const version = readCategoryVersion( category.meta );

	return {
		slug: category.slug,
		label: category.label ?? category.slug,
		description: category.description ?? '',
		...( version ? { version } : {} ),
	};
}

function buildListQuery( params ) {
	const search = new URLSearchParams();
	if ( params.category ) {
		search.set( 'category', params.category );
	}
	if ( params.page ) {
		search.set( 'page', String( params.page ) );
	}
	if ( params.per_page ) {
		search.set( 'per_page', String( params.per_page ) );
	}
	const query = search.toString();
	return query ? `?${ query }` : '';
}

function extractAbilityName( item ) {
	if ( item && 'object' === typeof item && 'name' in item && 'string' === typeof item.name ) {
		return item.name;
	}
	return undefined;
}

function extractCategorySlug( item ) {
	if ( item && 'object' === typeof item && 'slug' in item && 'string' === typeof item.slug ) {
		return item.slug;
	}
	return undefined;
}

async function listResource( endpoint, params, config ) {
	try {
		const response = await callWpApi( `${ endpoint }${ buildListQuery( params ) }`, 'GET' );
		const raw = Array.isArray( response.data ) ? response.data : [];

		const items = [];
		const skipped = [];

		for ( const item of raw ) {
			const result = config.schema.safeParse( item );
			if ( result.success ) {
				items.push( config.parse( result.data ) );
			} else {
				skipped.push( { name: config.extractSkippedName( item ), reason: result.error.message } );
			}
		}

		if ( skipped.length > 0 ) {
			logger.warn( config.skippedLogMessage, { skipped } );
		}

		return {
			supported: true,
			items,
			skipped,
			totalItems: response.totalItems,
			totalPages: response.totalPages,
		};
	} catch ( error ) {
		if ( isNotSupportedError( error ) ) {
			return { supported: false, items: [], skipped: [] };
		}
		throw error;
	}
}

export async function listAbilityCategories( params = {} ) {
	const result = await listResource(
		`${ WP_ABILITIES_API_NAMESPACE }/categories`,
		params,
		{
			schema: WpAbilityCategorySchema,
			parse: parseAbilityCategory,
			extractSkippedName: extractCategorySlug,
			skippedLogMessage: 'Some ability categories were skipped because they did not match the expected schema',
		},
	);

	return {
		supported: result.supported,
		categories: result.items,
		skipped: result.skipped,
		totalItems: result.totalItems,
		totalPages: result.totalPages,
	};
}

export async function listAbilities( params = {} ) {
	const result = await listResource(
		`${ WP_ABILITIES_API_NAMESPACE }/abilities`,
		params,
		{
			schema: WpAbilitySchema,
			parse: parseAbility,
			extractSkippedName: extractAbilityName,
			skippedLogMessage: 'Some abilities were skipped because they did not match the expected schema',
		},
	);

	return {
		supported: result.supported,
		abilities: result.items,
		skipped: result.skipped,
		totalItems: result.totalItems,
		totalPages: result.totalPages,
	};
}

function normalizeInput( input ) {
	if ( typeof input !== 'string' ) {
		return input;
	}
	const trimmed = input.trim();
	if ( '' === trimmed ) {
		return undefined;
	}
	if ( ! trimmed.startsWith( '{' ) && ! trimmed.startsWith( '[' ) ) {
		return input;
	}
	try {
		return JSON.parse( trimmed );
	} catch {
		return input;
	}
}

function hasInput( input ) {
	if ( input === undefined || null === input ) {
		return false;
	}
	if ( 'object' === typeof input && ! Array.isArray( input ) && 0 === Object.keys( input ).length ) {
		return false;
	}
	if ( Array.isArray( input ) && 0 === input.length ) {
		return false;
	}
	return true;
}

function isPlainInputObject( value ) {
	return 'object' === typeof value && value !== null && ! Array.isArray( value );
}

function serializeQueryScalar( value ) {
	if ( 'boolean' === typeof value ) {
		return value ? 'true' : 'false';
	}
	if ( null === value ) {
		return '';
	}
	return String( value );
}

export function buildAbilityRunInputQuery( input ) {
	if ( ! isPlainInputObject( input ) ) {
		return `?input=${ encodeURIComponent( JSON.stringify( input ) ) }`;
	}

	const params = new URLSearchParams();
	for ( const [ key, value ] of Object.entries( input ) ) {
		if ( value === undefined ) {
			continue;
		}
		if ( isPlainInputObject( value ) || Array.isArray( value ) ) {
			return `?input=${ encodeURIComponent( JSON.stringify( input ) ) }`;
		}
		params.append( `input[${ key }]`, serializeQueryScalar( value ) );
	}

	const query = params.toString();
	return query ? `?${ query }` : '';
}

function chooseExecuteMethod( annotations ) {
	if ( true === annotations.destructive && true === annotations.idempotent ) {
		return 'DELETE';
	}
	if ( true === annotations.readonly ) {
		return 'GET';
	}
	return 'POST';
}

export async function executeAbility( args ) {
	const { name, input: rawInput, annotations } = args;
	const input = normalizeInput( rawInput );
	const { namespace, ability } = splitAbilityName( name );
	const method = chooseExecuteMethod( annotations );
	const basePath = `${ WP_ABILITIES_API_NAMESPACE }/abilities/${ namespace }/${ ability }/run`;

	try {
		const sendInput = hasInput( input );

		if ( 'POST' === method ) {
			const body = sendInput ? { input } : {};
			const response = await callWpApi( basePath, 'POST', body );
			return response.data;
		}

		const query = sendInput ? buildAbilityRunInputQuery( input ) : '';
		const response = await callWpApi( `${ basePath }${ query }`, method );
		return response.data;
	} catch ( error ) {
		if ( isAbilityNotFoundError( error ) || isNotSupportedError( error ) ) {
			throw new WpAbilityNotFoundError( name );
		}
		if ( isPermissionError( error ) ) {
			throw new WpAbilityPermissionError( name );
		}
		throw error;
	}
}
