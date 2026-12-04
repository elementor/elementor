import { getElementInteractions, getElementStyles } from '@elementor/editor-elements';
import { type StyleDefinition, type StyleDefinitionID } from '@elementor/editor-styles';
import { stylesRepository } from '@elementor/editor-styles-repository';
import { decodeString } from '@elementor/utils';

import { isV4Element } from '../legacy/is-v4-element';
import { type LegacyModel } from '../legacy/types';

type ClassesSettingValue = { $$type: 'classes'; value: StyleDefinitionID[] };

type SettingsModel = { attributes?: Record< string, unknown > };

let globalStylesById: Map< StyleDefinitionID, StyleDefinition > | null = null;

// Built once per change instead of once per row: rows look up global classes by id.
const getGlobalStyle = ( styleId: StyleDefinitionID ) => {
	if ( ! globalStylesById ) {
		globalStylesById = new Map( stylesRepository.all().map( ( style ) => [ style.id, style ] ) );
	}

	return globalStylesById.get( styleId ) ?? null;
};

export function invalidateLayerDataCache() {
	globalStylesById = null;
}

const getId = ( model: LegacyModel ) => model.get( 'id' ) as string;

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
	if ( ! isV4Element( model ) ) {
		return 0;
	}

	try {
		const fromContainer = getElementInteractions( getId( model ) );

		if ( fromContainer ) {
			return countItems( fromContainer );
		}
	} catch {
		// Fall back to the model below.
	}

	return countItems( model.get( 'interactions' ) );
}

const hasCustomCss = ( style: StyleDefinition | null | undefined ) =>
	!! style?.variants?.some( ( variant ) => {
		const raw = variant.custom_css?.raw;

		return 'string' === typeof raw && '' !== decodeString( raw, raw ).trim();
	} );

const getLocalStyles = ( model: LegacyModel ): StyleDefinition[] => {
	const styles =
		getElementStyles( getId( model ) ) ??
		( model.get( 'styles' ) as Record< string, StyleDefinition > | undefined );

	return styles ? Object.values( styles ) : [];
};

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

// The style whose Custom CSS the badge opens: the element's own style first, then the first applied class that has some.
export function getCustomCssStyleId( model: LegacyModel ): StyleDefinitionID | null {
	if ( ! isV4Element( model ) ) {
		return null;
	}

	const localStyle = getLocalStyles( model ).find( hasCustomCss );

	if ( localStyle ) {
		return localStyle.id;
	}

	return getAppliedClassIds( model ).find( ( classId ) => hasCustomCss( getGlobalStyle( classId ) ) ) ?? null;
}
