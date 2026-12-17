import * as React from 'react';
import { createPortal } from 'react-dom';
import { __ } from '@wordpress/i18n';

import { SpotlightBackdrop, useCanvasDocument, useEscapeOnCanvas } from './edit-mode-infra';

type ModalProps = {
	topLevelElementDom: HTMLElement | null;
	onClose: () => void;
};

export function ComponentModal( { topLevelElementDom, onClose }: ModalProps ) {
	const canvasDocument = useCanvasDocument();

	useEscapeOnCanvas( canvasDocument, onClose );

	if ( ! canvasDocument?.body ) {
		return null;
	}

	return createPortal(
		<>
			<BlockEditPage />
			<SpotlightBackdrop
				canvas={ canvasDocument }
				element={ topLevelElementDom }
				onExit={ onClose }
				ariaLabel={ __( 'Exit component editing mode', 'elementor' ) }
			/>
		</>,
		canvasDocument.body
	);
}

/**
 * when switching to another document id, we get a document handler when hovering
 * this functionality originates in Pro, and is intended for editing templates, e.g. header/footer
 * in components we don't want that, so the easy way out is to prevent it of being displayed via a CSS rule
 */
function BlockEditPage() {
	const blockV3DocumentHandlesStyles = `
	.elementor-editor-active {
		& .elementor-section-wrap.ui-sortable {
			display: contents;
		}

		& *[data-editable-elementor-document]:not(.elementor-edit-mode):hover {
			& .elementor-document-handle:not(.elementor-document-save-back-handle) {
				display: none;

				&::before,
				& .elementor-document-handle__inner {
					display: none;
				}
			}
		}
	}
	`;

	return <style data-e-style-id="e-block-v3-document-handles-styles">{ blockV3DocumentHandlesStyles }</style>;
}
