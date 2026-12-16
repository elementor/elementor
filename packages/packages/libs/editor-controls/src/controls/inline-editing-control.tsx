import * as React from 'react';
import { type ComponentProps, useCallback, useState } from 'react';
import { escapedHtmlPropTypeUtil } from '@elementor/editor-props';
import { Box, Stack, type SxProps, type Theme } from '@elementor/ui';
import { type Editor } from '@tiptap/react';

import { useBoundProp, usePropKeyContext } from '../bound-prop-context';
import { ControlHeaderActions, useControlHeaderInjections } from '../components/control-header-location';
import { ControlLabel } from '../components/control-label';
import { InlineEditor } from '../components/inline-editor';
import { InlineEditorToolbar } from '../components/inline-editor-toolbar';
import ControlActions from '../control-actions/control-actions';
import { ControlActionsTargetProvider } from '../control-actions/control-actions-target';
import { hasExternalControlHeaderInjections } from '../control-header/init';
import { createControl } from '../create-control';
import { extractInlineHtmlContent } from '../utils/inline-editing';
import { type ControlProps, type ControlVariant } from '../utils/types';
import { type AppPromotion } from './app-promotion-trigger';

type Props = ControlProps< {
	sx?: SxProps< Theme >;
	attributes?: Record< string, string >;
	props?: ComponentProps< 'div' >;
	label?: string;
	promotion?: AppPromotion;
	controlVariant?: ControlVariant;
} >;

// Numbers are theme spacing units, strings are CSS lengths.
type Spacing = number | string;

type VariantConfig = {
	showToolbar: boolean;
	padding: { block: Spacing; inline: Spacing };
	editorStyle: React.CSSProperties;
	toolbarSpace: number;
};

// Compact mirrors the panel's tiny text inputs, sized to two rows. These values come from the
// @elementor/ui MuiOutlinedInput `size: tiny` style (`.MuiInputBase-input` padding `6.5px 8px` and
// TINY_OUTLINED_INPUT_HEIGHT), which the package doesn't export. Keep them in sync if that style changes.
const TINY_INPUT_PADDING_BLOCK = '6.5px';
const TINY_INPUT_PADDING_INLINE = 1; // theme.spacing( 1 ) = 8px
const TINY_INPUT_LINE_HEIGHT = '1.25em';
const COMPACT_ROWS = 2;

const VARIANTS: Record< ControlVariant, VariantConfig > = {
	default: {
		showToolbar: true,
		padding: { block: 0.8, inline: 0.8 },
		editorStyle: { minHeight: '100px' },
		toolbarSpace: 5,
	},
	compact: {
		showToolbar: false,
		padding: { block: TINY_INPUT_PADDING_BLOCK, inline: TINY_INPUT_PADDING_INLINE },
		editorStyle: {
			lineHeight: TINY_INPUT_LINE_HEIGHT,
			minHeight: `calc(${ COMPACT_ROWS } * ${ TINY_INPUT_LINE_HEIGHT })`,
		},
		toolbarSpace: 0,
	},
};

export const InlineEditingControl = createControl(
	( { sx, attributes, props, label, promotion, controlVariant = 'default', context: { elementId } }: Props ) => {
		const variant = VARIANTS[ controlVariant ];
		const { setValue, placeholder, value } = useBoundProp( escapedHtmlPropTypeUtil );
		const { value: rawValue } = usePropKeyContext();
		const content = value ?? extractInlineHtmlContent( rawValue );
		const [ editor, setEditor ] = useState< Editor | null >( null );
		const headerInjections = useControlHeaderInjections();

		const handleChange = useCallback(
			( newValue: unknown ) => {
				const html = ( newValue ?? '' ) as string;

				setValue( html );
			},
			[ setValue ]
		);

		const editorField = (
			<ControlActionsTargetProvider elementId={ elementId } controlType="inline-editing">
				<ControlActions>
					<Box sx={ { position: 'relative' } }>
						{ variant.showToolbar && editor && editor.isEditable && (
							<InlineEditorToolbar
								editor={ editor }
								elementId={ elementId }
								sx={ ( theme: Theme ) => ( {
									boxShadow: 'none',
									border: '1px solid',
									borderColor: theme.palette.text.secondary,
									mb: 0.5,
								} ) }
								inControlPanel={ true }
							/>
						) }
						<Box
							sx={ ( theme: Theme ) => ( {
								py: variant.padding.block,
								px: variant.padding.inline,
								border: '1px solid',
								borderColor: theme.palette.text.secondary,
								borderRadius: '8px',
								transition: 'border-color .2s ease, box-shadow .2s ease',
								'&:hover': {
									borderColor: theme.palette.text.primary,
								},
								'&:focus-within': {
									borderColor: theme.palette.text.primary,
									boxShadow: `0 0 0 1px ${ theme.palette.text.primary }`,
								},
								'& .ProseMirror:focus': {
									outline: 'none',
								},
								'& .ProseMirror': {
									...variant.editorStyle,
									fontSize: '12px',
									'& a': {
										color: 'inherit',
									},
									'& .elementor-inline-editor-reset': {
										margin: 0,
										padding: 0,
									},
									'&.is-empty::before': {
										content: 'attr(data-placeholder)',
										color: 'text.tertiary',
										pointerEvents: 'none',
										position: 'absolute',
										opacity: 0.6,
									},
								},
								'.strip-styles *': {
									all: 'unset',
								},
								...sx,
							} ) }
							{ ...attributes }
							{ ...props }
						>
							<InlineEditor
								value={ content }
								setValue={ handleChange }
								placeholder={ placeholder ?? null }
								onEditorCreate={ setEditor }
								onEditorDestroy={ () => setEditor( null ) }
								sx={ {
									paddingBlockStart: variant.toolbarSpace,
								} }
							/>
						</Box>
					</Box>
				</ControlActions>
			</ControlActionsTargetProvider>
		);

		const hasThirdPartyHeaderActions =
			Boolean( elementId ) && hasExternalControlHeaderInjections( headerInjections );

		if ( ! label && ! promotion && ! hasThirdPartyHeaderActions ) {
			return editorField;
		}

		return (
			<Stack gap={ 1 }>
				<Stack direction="row" alignItems="center" justifyContent="space-between">
					<ControlLabel>{ label }</ControlLabel>
					<Stack direction="row" alignItems="center" gap={ 0.5 }>
						<ControlHeaderActions
							elementId={ elementId }
							controlType="inline-editing"
							promotion={ promotion }
						/>
					</Stack>
				</Stack>
				{ editorField }
			</Stack>
		);
	}
);
