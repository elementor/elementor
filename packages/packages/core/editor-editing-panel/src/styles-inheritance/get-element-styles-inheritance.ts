import {
	type ElementID,
	getContainer,
	getDefaultStyleTagFromPreviewElement,
	getElementSetting,
} from '@elementor/editor-elements';
import { classesPropTypeUtil, type ClassesPropValue } from '@elementor/editor-props';
import { getBreakpointsTree } from '@elementor/editor-responsive';

import { getElementClassesProp } from '../utils/element-local-style';
import { getResolvedAppliedStyleIds } from './applied-style-ids-registry';
import { createStylesInheritance } from './create-styles-inheritance';
import { getAppliedStyles } from './get-applied-styles';
import { type StylesInheritanceAPI } from './types';

// The same cascade as `StyleInheritanceProvider`, for code that runs outside the Style tab's React tree.
export function getElementStylesInheritance( elementId: ElementID ): StylesInheritanceAPI | null {
	const container = getContainer( elementId );
	const classesProp = getElementClassesProp( elementId );

	if ( ! container || ! classesProp ) {
		return null;
	}

	const appliedStyles = getAppliedStyles( {
		elementTypeKey: container.model.get( 'widgetType' ) || container.model.get( 'elType' ),
		appliedStyleIds:
			classesPropTypeUtil.extract( getElementSetting< ClassesPropValue >( elementId, classesProp ) ) ?? [],
		resolvedStyleIds: getResolvedAppliedStyleIds( elementId ),
		defaultTagStyleId: getDefaultStyleTagFromPreviewElement( elementId ),
		activeStyleId: null,
	} );

	return createStylesInheritance( appliedStyles, getBreakpointsTree() );
}
