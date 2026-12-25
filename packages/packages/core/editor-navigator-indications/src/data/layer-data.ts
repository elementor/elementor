import { isAtomicElement } from '@elementor/editor-elements';
import { type StyleDefinition, type StyleDefinitionID } from '@elementor/editor-styles';
import { stylesRepository } from '@elementor/editor-styles-repository';
import { decodeString } from '@elementor/utils';

import { type LegacyModel } from '../legacy/types';

// Everything is read from the element's own model, which the Structure panel row already holds: no tree lookups.

type ClassesSettingValue = { $$type: 'classes'; value: StyleDefinitionID[] };

type SettingsModel = { attributes?: Record< string, unknown > };

let globalStylesById: Map< StyleDefinitionID, StyleDefinition > | null = null;

// Global classes are looked up by id for every row, so the lookup is built once and dropped when they change.
const getGlobalStyle = ( styleId: StyleDefinitionID ) => {
	if ( ! globalStylesById ) {
		globalStylesById = new Map( stylesRepository.all().map( ( style ) => [ style.id, style ] ) );
	}

	return globalStylesById.get( styleId ) ?? null;
};

export function invalidateGlobalStyles() {
	globalStylesById = null;
}

export function isV4Element( model: LegacyModel ) {
	const elType = model.get( 'elType' ) as string | undefined;
	const type = 'widget' === elType ? ( model.get( 'widgetType' ) as string | undefined ) : elType;

	return isAtomicElement( type );
}

const countItems = ( interactions: unknown ): number => {
	try {
		const payload = 'string' === typeof interactions ? JSON.parse( interactions ) : interactions;
		const items = ( payload as { items?: unknown } | null )?.items;

		return Array.isArray( items ) ? items.length : 0;
	} catch {
		// Older documents may store invalid serialized interaction data.
		return 0;
	}
};

export function getInteractionCount( model: LegacyModel ): number {
	return isV4Element( model ) ? countItems( model.get( 'interactions' ) ) : 0;
}

const hasCustomCss = ( style: StyleDefinition | null | undefined ) =>
	!! style?.variants?.some( ( variant ) => {
		const raw = variant.custom_css?.raw;

		return 'string' === typeof raw && '' !== decodeString( raw, raw ).trim();
	} );

const getAppliedClassIds = ( model: LegacyModel ): StyleDefinitionID[] => {
	const settings = ( model.get( 'settings' ) as SettingsModel | undefined )?.attributes ?? {};

	return Object.values( settings )
		.filter(
			( value ): value is ClassesSettingValue =>
				'classes' === ( value as ClassesSettingValue | null )?.$$type &&
				Array.isArray( ( value as ClassesSettingValue ).value )
		)
		.flatMap( ( value ) => value.value );
};

// The style whose Custom CSS the indicator opens: the element's own style first, then the first applied class that has some.
export function getCustomCssStyleId( model: LegacyModel ): StyleDefinitionID | null {
	if ( ! isV4Element( model ) ) {
		return null;
	}

	const localStyles = Object.values(
		( model.get( 'styles' ) as Record< string, StyleDefinition > | undefined ) ?? {}
	);
	const localStyle = localStyles.find( hasCustomCss );

	if ( localStyle ) {
		return localStyle.id;
	}

	return getAppliedClassIds( model ).find( ( classId ) => hasCustomCss( getGlobalStyle( classId ) ) ) ?? null;
}
