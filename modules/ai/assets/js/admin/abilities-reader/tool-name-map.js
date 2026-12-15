import { ABILITY_NAME_PATTERN } from './types';

const NAMESPACE_ABILITY_SEPARATOR = '_';

const MAX_TOOL_NAME_LENGTH = 64;

const HASH_SUFFIX_LENGTH = 8;

/* eslint-disable no-bitwise */
function fnv1aHex( input ) {
	let hash = 0x811c9dc5;
	for ( let i = 0; i < input.length; i += 1 ) {
		hash ^= input.charCodeAt( i );
		hash = Math.imul( hash, 0x01000193 ) >>> 0;
	}
	return hash.toString( 16 ).padStart( HASH_SUFFIX_LENGTH, '0' );
}
/* eslint-enable no-bitwise */

function assertValidAbilityName( abilityName ) {
	if ( ! ABILITY_NAME_PATTERN.test( abilityName ) ) {
		throw new Error( `Invalid ability name "${ abilityName }": must match "namespace/ability-name" using only lowercase letters, digits and dashes.` );
	}
}

export function abilityNameToToolName( abilityName ) {
	assertValidAbilityName( abilityName );
	const [ namespace, ability ] = abilityName.split( '/' );
	const candidate = `${ namespace }${ NAMESPACE_ABILITY_SEPARATOR }${ ability }`;
	if ( candidate.length <= MAX_TOOL_NAME_LENGTH ) {
		return candidate;
	}
	const hash = fnv1aHex( abilityName );
	const budget = MAX_TOOL_NAME_LENGTH - NAMESPACE_ABILITY_SEPARATOR.length - HASH_SUFFIX_LENGTH;
	const truncatedNamespace = namespace.slice( 0, Math.max( 1, budget ) );
	return `${ truncatedNamespace }${ NAMESPACE_ABILITY_SEPARATOR }${ hash }`;
}

export function buildToolNameMap( abilityNames ) {
	const toolToAbility = new Map();
	const abilityToTool = new Map();
	const skipped = [];

	for ( const abilityName of abilityNames ) {
		let toolName;
		try {
			toolName = abilityNameToToolName( abilityName );
		} catch ( error ) {
			skipped.push( {
				abilityName,
				reason: error instanceof Error ? error.message : String( error ),
			} );
			continue;
		}

		if ( toolToAbility.has( toolName ) ) {
			const previous = toolToAbility.get( toolName );
			skipped.push( {
				abilityName,
				reason: `Tool-name collision: maps to "${ toolName }" but ability "${ previous }" already claimed it.`,
			} );
			continue;
		}

		toolToAbility.set( toolName, abilityName );
		abilityToTool.set( abilityName, toolName );
	}

	return {
		hasAbility: ( abilityName ) => abilityToTool.has( abilityName ),
		toToolName: ( abilityName ) => {
			const existing = abilityToTool.get( abilityName );
			if ( existing ) {
				return existing;
			}
			return abilityNameToToolName( abilityName );
		},
		toAbilityName: ( toolName ) => toolToAbility.get( toolName ),
		entries: () => Array.from( toolToAbility.entries() ),
		skipped,
	};
}
