import { useMemo } from 'react';
import { createElementStyle, deleteElementStyle, shouldCreateNewLocalStyle } from '@elementor/editor-elements';
import { stringPropTypeUtil } from '@elementor/editor-props';
import {
	type CustomCss,
	getVariantByMeta,
	type StyleDefinition,
	type StyleDefinitionVariant,
} from '@elementor/editor-styles';
import { ELEMENTS_STYLES_RESERVED_LABEL, type StylesProvider } from '@elementor/editor-styles-repository';
import { undoable } from '@elementor/editor-v1-adapters';
import { decodeString, encodeString } from '@elementor/utils';

import { useClassesProp } from '../contexts/classes-prop-context';
import { useElement } from '../contexts/element-context';
import { useLinkedElements } from '../contexts/linked-elements-context';
import { useStyle } from '../contexts/style-context';
import { StylesProviderCannotUpdatePropsError } from '../errors';
import { type StyleTarget, withLinkedTargets } from '../utils/local-style-targets';
import { getSubtitle, getTitle, HISTORY_DEBOUNCE_WAIT } from './use-styles-fields';
import { useStylesRerender } from './use-styles-rerender';

type UpdateStyleTarget = StyleTarget & {
	styleId: StyleDefinition[ 'id' ];
	provider: StylesProvider;
};

type UpdateStyleReturn = {
	styleId: StyleDefinition[ 'id' ];
	provider: StylesProvider;
	prevCustomCss: CustomCss | null;
};

type CreateStyleReturn = {
	createdStyleId: StyleDefinition[ 'id' ];
};

type UndoableUpdateStylePayload = {
	targets: StyleTarget[];
	customCss: CustomCss;
	propDisplayName: string;
};

type TargetReturn = UpdateStyleReturn | CreateStyleReturn;

export const useCustomCss = () => {
	const {
		element: { id: elementId },
	} = useElement();
	const { id: styleId, meta, provider } = useStyle();
	const style = provider?.actions.get( styleId, { elementId } );
	const classesProp = useClassesProp();
	const linkedElementIds = useLinkedElements();
	const undoableUpdateStyle = useUndoableActions( { meta } );

	const currentStyleId = styleId ? styleId : null;
	const currentProvider = styleId ? provider : null;

	useStylesRerender();

	const variant = style ? getVariantByMeta( style, meta ) : null;

	const setCustomCss = (
		raw: string,
		{ history: { propDisplayName } }: { history: { propDisplayName: string } }
	) => {
		const newValue = { raw: encodeString( sanitize( raw ) ) };

		undoableUpdateStyle( {
			targets: withLinkedTargets( {
				target: { elementId, classesProp, styleId: currentStyleId, provider: currentProvider },
				linkedElementIds,
				isClearing: ! newValue.raw,
			} ),
			customCss: newValue,
			propDisplayName,
		} );
	};

	const customCss = variant?.custom_css?.raw ? { raw: decodeString( variant.custom_css.raw ) } : null;

	return {
		customCss,
		setCustomCss,
	};
};

function useUndoableActions( { meta: { breakpoint, state } }: { meta: StyleDefinitionVariant[ 'meta' ] } ) {
	return useMemo( () => {
		const meta = { breakpoint, state };

		return undoable(
			{
				do: ( { targets, customCss }: UndoableUpdateStylePayload ): TargetReturn[] =>
					targets.map( ( target ) =>
						shouldCreateNewLocalStyle< StylesProvider >( target )
							? create( target, customCss )
							: update( target as UpdateStyleTarget, customCss )
					),
				undo: ( { targets }: UndoableUpdateStylePayload, doReturn: TargetReturn[] ) => {
					targets.forEach( ( target, index ) => {
						if ( shouldCreateNewLocalStyle< StylesProvider >( target ) ) {
							undoCreate( target, doReturn[ index ] as CreateStyleReturn );
							return;
						}

						undoUpdate( target, doReturn[ index ] as UpdateStyleReturn );
					} );
				},
				redo: (
					{ targets, customCss }: UndoableUpdateStylePayload,
					doReturn: TargetReturn[]
				): TargetReturn[] =>
					targets.map( ( target, index ) =>
						shouldCreateNewLocalStyle< StylesProvider >( target )
							? create( target, customCss, doReturn[ index ] as CreateStyleReturn )
							: update( target as UpdateStyleTarget, customCss )
					),
			},
			{
				title: ( { targets: [ { provider, styleId, elementId } ] } ) =>
					getTitle( { provider, styleId, elementId } ),
				subtitle: ( { targets: [ { provider, styleId, elementId } ], propDisplayName } ) =>
					getSubtitle( { provider, styleId, elementId, propDisplayName } ),
				debounce: { wait: HISTORY_DEBOUNCE_WAIT },
			}
		);

		function create(
			{ elementId, classesProp }: StyleTarget,
			customCss: CustomCss,
			redoArgs?: CreateStyleReturn
		): CreateStyleReturn {
			const createdStyle = createElementStyle( {
				elementId,
				classesProp,
				meta,
				label: ELEMENTS_STYLES_RESERVED_LABEL,
				props: {},
				custom_css: customCss,
				styleId: redoArgs?.createdStyleId,
			} );

			return { createdStyleId: createdStyle };
		}

		function undoCreate( { elementId }: StyleTarget, { createdStyleId }: CreateStyleReturn ) {
			deleteElementStyle( elementId, createdStyleId );
		}

		function update(
			{ elementId, provider, styleId }: UpdateStyleTarget,
			customCss: CustomCss
		): UpdateStyleReturn {
			if ( ! provider.actions.updateCustomCss ) {
				throw new StylesProviderCannotUpdatePropsError( {
					context: { providerKey: provider.getKey() },
				} );
			}

			const style = provider.actions.get( styleId, { elementId } );
			const prevCustomCss = getCurrentCustomCss( style, meta );

			provider.actions.updateCustomCss( { id: styleId, meta, custom_css: customCss }, { elementId } );

			return { styleId, provider, prevCustomCss };
		}

		function undoUpdate( { elementId }: StyleTarget, { styleId, provider, prevCustomCss }: UpdateStyleReturn ) {
			provider.actions.updateCustomCss?.(
				{ id: styleId, meta, custom_css: prevCustomCss ?? { raw: '' } },
				{ elementId }
			);
		}
	}, [ breakpoint, state ] );
}

function getCurrentCustomCss( style: StyleDefinition | null, meta: StyleDefinitionVariant[ 'meta' ] ) {
	if ( ! style ) {
		return null;
	}

	const variant = getVariantByMeta( style, meta );

	return variant?.custom_css ?? null;
}

function sanitize( raw: string ) {
	return stringPropTypeUtil.schema.safeParse( stringPropTypeUtil.create( raw ) ).data?.value?.trim() ?? '';
}
