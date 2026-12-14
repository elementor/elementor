import * as React from 'react';
import { forwardRef, type MouseEvent, useCallback, useImperativeHandle, useState } from 'react';
import { type PromotionTrackingData, trackUpgradePromotionClick, trackViewPromotion } from '@elementor/editor-controls';
import { PromotionChip, PromotionPopover, useCanvasClickHandler } from '@elementor/editor-ui';
import { Box } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type SiteContentCreatePromotion } from '../../../content-types';

export type CreatePromotionChipRef = {
	toggle: () => void;
};

type Props = {
	promotion: SiteContentCreatePromotion;
};

export const CreatePromotionChip = forwardRef< CreatePromotionChipRef, Props >( ( { promotion }, ref ) => {
	const [ isOpen, setIsOpen ] = useState( false );

	useCanvasClickHandler( isOpen, () => setIsOpen( false ) );

	const trackingData: PromotionTrackingData = {
		target_name: promotion.trackingTargetName,
		target_location: 'widget_panel',
	};

	const toggle = useCallback( () => {
		setIsOpen( ( previous ) => {
			if ( ! previous ) {
				trackViewPromotion( { target_name: promotion.trackingTargetName, target_location: 'widget_panel' } );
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
