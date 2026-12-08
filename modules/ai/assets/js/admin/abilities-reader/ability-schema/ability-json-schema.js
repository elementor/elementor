import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv-provider.js';
import { createLogger } from '../logger';

const logger = createLogger();

const jsonSchemaValidator = new AjvJsonSchemaValidator();

export const LOOSE_INPUT_KEY = 'input';

const LOOSE_INPUT_DESCRIPTION = 'Input payload for this WordPress ability. The site did not expose a usable JSON Schema for this ability, so construct the input based on the ability description and label.';

const CONFIRMATION_KEY = 'confirmationMessage';

const CONFIRMATION_PROPERTY_SCHEMA = {
	type: 'string',
	description: 'REQUIRED: Clear explanation of what this destructive ability will do and its impact, shown to the user before proceeding.',
};

export const LOOSE_ABILITY_INPUT_SCHEMA = {
	type: 'object',
	properties: {
		[ LOOSE_INPUT_KEY ]: {
			description: LOOSE_INPUT_DESCRIPTION,
		},
	},
};

function isPlainObject( value ) {
	return 'object' === typeof value && value !== null && ! Array.isArray( value );
}

function normalizeObjectSchemaProperties( schema ) {
	if ( isPlainObject( schema.properties ) ) {
		return schema;
	}

	return {
		...schema,
		properties: {},
	};
}

function isObjectJsonSchema( schema ) {
	return isPlainObject( schema ) && 'object' === schema.type;
}

function buildLooseInputAdapter() {
	return {
		inputSchema: LOOSE_ABILITY_INPUT_SCHEMA,
		mode: 'loose',
		extractInput: ( args ) => args[ LOOSE_INPUT_KEY ],
	};
}

function stripReservedKeys( args ) {
	const out = {};
	for ( const [ key, value ] of Object.entries( args ) ) {
		if ( key !== CONFIRMATION_KEY ) {
			out[ key ] = value;
		}
	}
	return out;
}

export function normalizeAbilityInputSchema( schema, abilityName ) {
	if ( ! isObjectJsonSchema( schema ) ) {
		logger.warn( 'Falling back to loose input schema: top-level JSON Schema is not type=object', {
			abilityName,
			topLevelType: isPlainObject( schema ) ? schema.type : typeof schema,
		} );
		return buildLooseInputAdapter();
	}

	return {
		inputSchema: normalizeObjectSchemaProperties( schema ),
		mode: 'typed',
		extractInput: ( args ) => stripReservedKeys( args ),
	};
}

export function normalizeAbilityOutputSchema( schema, abilityName ) {
	if ( schema === undefined || null === schema ) {
		return undefined;
	}
	if ( ! isObjectJsonSchema( schema ) ) {
		logger.warn( 'Skipping output schema registration: output_schema could not be used', {
			abilityName,
			topLevelType: isPlainObject( schema ) ? schema.type : typeof schema,
		} );
		return undefined;
	}
	return schema;
}

export function injectConfirmationMessageIntoSchema( schema, abilityName ) {
	const properties = {
		...( isPlainObject( schema.properties ) ? schema.properties : {} ),
	};
	if ( CONFIRMATION_KEY in properties ) {
		throw new Error( `Ability "${ abilityName }" defines a "${ CONFIRMATION_KEY }" input field that conflicts with the consent-gate parameter. Cannot register this ability with consent-gating intact.` );
	}
	properties[ CONFIRMATION_KEY ] = CONFIRMATION_PROPERTY_SCHEMA;

	const required = Array.isArray( schema.required )
		? [ ...schema.required ]
		: [];
	if ( ! required.includes( CONFIRMATION_KEY ) ) {
		required.push( CONFIRMATION_KEY );
	}

	return {
		...schema,
		properties,
		required,
	};
}

export function validateAgainstJsonSchema( schema, data, label ) {
	const validator = jsonSchemaValidator.getValidator( schema );
	const result = validator( data );
	if ( ! result.valid ) {
		throw new Error( `Invalid arguments for ${ label }: ${ result.errorMessage ?? 'validation failed' }` );
	}
	return result.data;
}

export function promptArgumentsFromJsonSchema( schema ) {
	if ( ! schema || ! isPlainObject( schema.properties ) ) {
		return undefined;
	}
	const properties = schema.properties;
	const required = new Set( Array.isArray( schema.required ) ? schema.required : [] );
	return Object.entries( properties ).map( ( [ name, property ] ) => ( {
		name,
		description: 'string' === typeof property.description ? property.description : undefined,
		required: required.has( name ),
	} ) );
}
