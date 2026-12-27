import * as React from 'react';
import { forwardRef, type MouseEvent, useCallback, useImperativeHandle, useState } from 'react';
import { type PromotionTrackingData, trackUpgradePromotionClick, trackViewPromotion } from '@elementor/editor-controls';
import { PromotionChip, PromotionPopover, useCanvasClickHandler } from '@elementor/editor-ui';
import { Box } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type SiteContentCreatePromotion } from '../../../content-types';
import { useCloseOnEscape } from '../../../hooks/use-close-on-escape';

export type CreatePromotionChipRef = {
	toggle: () => void;
};

type Props = {
	promotion: SiteContentCreatePromotion;
};

export const CreatePromotionChip = forwardRef< CreatePromotionChipRef, Props >( ( { promotion }, ref ) => {
	const [ isOpen, setIsOpen ] = useState( false );

	const close = useCallback( () => setIsOpen( false ), [] );

	useCanvasClickHandler( isOpen, close );
	// Esc closes only this prompt: without it the key reaches the editor's global shortcut and exits the panel.
	useCloseOnEscape( { isOpen, close } );

	const trackingData: PromotionTrackingData = {
		target_name: promotion.trackingTargetName,
		target_location: 'widget_panel',
		location_l1: 'site_content',
		location_l2: promotion.trackingTargetName,
	};

	const toggle = useCallback( () => {
		setIsOpen( ( previous ) => {
			if ( ! previous ) {
				trackViewPromotion( {
					target_name: promotion.trackingTargetName,
					target_location: 'widget_panel',
					location_l1: 'site_content',
					location_l2: promotion.trackingTargetName,
				} );
			}

			return ! previous;
		} );
	}, [ promotion.trackingTargetName ] );

	useImperativeHandle( ref, () => ( { toggle } ), [ toggle ] );

	return (
		<PromotionPopover
			open={ isOpen }
			title={ promotion.title }
			content={ promotion.content }
			ctaText={ promotion.ctaText ?? __( 'Upgrade now', 'elementor' ) }
			ctaUrl={ promotion.upgradeUrl }
			onClose={ ( event: MouseEvent ) => {
				event.stopPropagation();
				setIsOpen( false );
			} }
			onCtaClick={ () => trackUpgradePromotionClick( trackingData ) }
		>
			<Box
				onClick={ ( event: MouseEvent ) => {
					event.stopPropagation();
					toggle();
				} }
				sx={ { cursor: 'pointer', display: 'inline-flex' } }
			>
				<PromotionChip />
			</Box>
		</PromotionPopover>
	);
} );
