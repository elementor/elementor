import { type ElementID } from '@elementor/editor-elements';
import { type StyleDefinitionID } from '@elementor/editor-styles';
import { isElementsStylesProvider, type StylesProvider } from '@elementor/editor-styles-repository';

import { getElementClassesProp, getElementLocalStyle } from './element-local-style';

export type StyleTarget = {
	elementId: ElementID;
	classesProp: string;
	styleId: StyleDefinitionID | null;
	provider: StylesProvider | null;
};

type LinkedTargetsArgs = {
	target: StyleTarget;
	linkedElementIds: ElementID[];
	isClearing: boolean;
};

export const isLocalStyle = ( provider: StylesProvider | null, styleId: StyleDefinitionID | null ) =>
	! provider || ! styleId || isElementsStylesProvider( provider.getKey() );

export function getLocalStyleTargets( elementIds: ElementID[] ): StyleTarget[] {
	return elementIds.flatMap( ( elementId ) => {
		const classesProp = getElementClassesProp( elementId );

		if ( ! classesProp ) {
			return [];
		}

		const localStyle = getElementLocalStyle( elementId );

		return [
			{
				elementId,
				classesProp,
				styleId: localStyle?.styleId ?? null,
				provider: localStyle?.provider ?? null,
			},
		];
	} );
}

export function withLinkedTargets( { target, linkedElementIds, isClearing }: LinkedTargetsArgs ): StyleTarget[] {
	if ( ! isLocalStyle( target.provider, target.styleId ) ) {
		return [ target ];
	}

	// Clearing a value on an element without a local style would only create an empty one.
	const linkedTargets = getLocalStyleTargets( linkedElementIds ).filter(
		( { styleId } ) => ! isClearing || null !== styleId
	);

	return [ target, ...linkedTargets ];
}
