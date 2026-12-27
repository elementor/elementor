import { executeAbility, isExpectedAbilityRegistrationError } from '../abilities-client';
import { createLogger } from '../logger';

const logger = createLogger();

function buildResourceAnnotations( ability ) {
	const { annotations } = ability;
	const resourceAnnotations = {};

	if ( Array.isArray( annotations.audience ) ) {
		resourceAnnotations.audience = annotations.audience.filter(
			( role ) => 'user' === role || 'assistant' === role,
		);
	}
	if ( 'string' === typeof annotations.lastModified ) {
		resourceAnnotations.lastModified = annotations.lastModified;
	}
	if ( 'number' === typeof annotations.priority ) {
		resourceAnnotations.priority = annotations.priority;
	}

	return Object.keys( resourceAnnotations ).length > 0 ? resourceAnnotations : undefined;
}

function serializeResourceContents( uri, result ) {
	return {
		contents: [ {
			uri: uri.href,
			mimeType: 'application/json',
			text: JSON.stringify( result, null, 2 ),
		} ],
	};
}

export function registerAbilityResource( server, ability ) {
	if ( ! ability.uri ) {
		logger.warn( 'Skipping WP ability marked as resource without a URI in meta.mcp.uri or meta.uri', {
			abilityName: ability.name,
		} );
		return;
	}

	const resourceName = ability.name.replace( '/', '-' );

	server.registerResource(
		resourceName,
		ability.uri,
		{
			description: ability.description || ability.label || ability.name,
			mimeType: 'application/json',
			annotations: buildResourceAnnotations( ability ),
		},
		async ( uri ) => {
			try {
				const result = await executeAbility( {
					name: ability.name,
					input: undefined,
					annotations: ability.annotations,
				} );
				return serializeResourceContents( uri, result );
			} catch ( error ) {
				if ( ! isExpectedAbilityRegistrationError( error ) ) {
					logger.error( `wp-abilities resource "${ resourceName }" error`, { error, ability: ability.name } );
				}
				throw error;
			}
		},
	);
}
