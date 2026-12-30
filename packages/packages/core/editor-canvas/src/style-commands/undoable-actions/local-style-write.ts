import {
	createElementStyle,
	deleteElementStyle,
	type ElementID,
	getElementStyles,
	updateElementStyle,
} from '@elementor/editor-elements';
import {
	getVariantByMeta,
	type StyleDefinition,
	type StyleDefinitionID,
	type StyleDefinitionVariant,
} from '@elementor/editor-styles';
import { ELEMENTS_STYLES_RESERVED_LABEL } from '@elementor/editor-styles-repository';
import { undoable } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

export const LOCAL_STYLE_CLASSES_PROP = 'classes';

export const LOCAL_STYLE_META = {
	breakpoint: 'desktop',
	state: null,
} as const;

type LocalStyleWriteArgs = {
	elementId: ElementID;
	meta?: StyleDefinitionVariant[ 'meta' ];
	write: ( styleId?: StyleDefinitionID ) => StyleDefinitionID | undefined;
};

type LocalStyleRevertData = {
	elementId: ElementID;
	previousStyle: StyleDefinition | undefined;
	writtenStyleId: StyleDefinitionID | undefined;
};

export const undoableLocalStyleWrite = undoable(
	{
		do: ( { elementId, write }: LocalStyleWriteArgs, redoArgs?: LocalStyleRevertData ): LocalStyleRevertData => {
			const previousStyle = findLocalStyle( elementId );
			const writtenStyleId = write( redoArgs?.writtenStyleId );

			return { elementId, previousStyle, writtenStyleId };
		},
		undo: ( { meta }: LocalStyleWriteArgs, revertData: LocalStyleRevertData ) => {
			restoreLocalStyle( revertData, meta );
		},
	},
	{ title: __( 'Edit style', 'elementor' ) }
);

export function findLocalStyle( elementId: ElementID ): StyleDefinition | undefined {
	const styles = getElementStyles( elementId ) || {};
	const localStyle = Object.values( styles ).find( ( style ) => style.label === ELEMENTS_STYLES_RESERVED_LABEL );

	return localStyle ? structuredClone( localStyle ) : undefined;
}

function restoreLocalStyle(
	{ elementId, previousStyle, writtenStyleId }: LocalStyleRevertData,
	meta: StyleDefinitionVariant[ 'meta' ] = LOCAL_STYLE_META
) {
	if ( ! previousStyle ) {
		if ( writtenStyleId ) {
			deleteElementStyle( elementId, writtenStyleId );
		}

		return;
	}

	if ( ! findLocalStyle( elementId ) ) {
		recreateLocalStyle( elementId, previousStyle );

		return;
	}

	const previousVariant = getVariantByMeta( previousStyle, meta );

	updateElementStyle( {
		elementId,
		styleId: previousStyle.id,
		meta,
		props: previousVariant?.props ?? {},
		custom_css: previousVariant?.custom_css ?? null,
		mode: 'replace',
	} );
}

function recreateLocalStyle( elementId: ElementID, { id, label, variants }: StyleDefinition ) {
	const [ firstVariant, ...additionalVariants ] = variants;

	if ( ! firstVariant ) {
		return;
	}

	createElementStyle( {
		elementId,
		styleId: id,
		classesProp: LOCAL_STYLE_CLASSES_PROP,
		label,
		...firstVariant,
		additionalVariants,
	} );
}
