import * as React from 'react';
import { type ElementType, useRef } from 'react';
import { bindMenu, bindTrigger, Box, ListItemIcon, ListItemText, Menu, MenuItem, usePopupState } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type Slug } from '../../api/post';
import {
	getSiteContentType,
	isSiteContentCreateLocked,
	isSiteContentType,
	type SiteContentCreatePromotion,
} from '../../content-types';
import { useContentPanelCoordinator } from '../../contexts/content-panel-coordinator';
import useAccessiblePanelPostTypes from '../../hooks/use-accessible-panel-post-types';
import useCanCreate from '../../hooks/use-can-create';
import ContentPanelAddIconButton from './content-panel-add-icon-button';
import { CreatePromotionChip, type CreatePromotionChipRef } from './create-promotion/create-promotion-chip';
import {
	getPopupsUpsellPromotion,
	POPUPS_CONTENT_TYPE_SLUG,
	POPUPS_UPSELL_ICON,
} from './create-promotion/popups-upsell';

type CreateMenuItemProps = {
	disabled?: boolean;
	icon: ElementType;
	label: string;
	onSelect: () => void;
	promotion?: SiteContentCreatePromotion;
};

function CreateMenuItem( { disabled, icon: Icon, label, onSelect, promotion }: CreateMenuItemProps ) {
	const promotionRef = useRef< CreatePromotionChipRef >( null );
	const isLocked = Boolean( promotion );

	return (
		<MenuItem disabled={ disabled } onClick={ () => ( isLocked ? promotionRef.current?.toggle() : onSelect() ) }>
			<ListItemIcon>
				<Icon fontSize="small" color={ isLocked ? 'disabled' : 'action' } />
			</ListItemIcon>
			<ListItemText
				primary={ label }
				primaryTypographyProps={ {
					variant: 'body2',
					color: isLocked ? 'text.disabled' : 'text.primary',
				} }
			/>
			{ promotion && (
				<Box sx={ { flexShrink: 0, ml: 'auto', pl: 1 } }>
					<CreatePromotionChip ref={ promotionRef } promotion={ promotion } />
				</Box>
			) }
		</MenuItem>
	);
}

function ContentTypeCreateMenuItem( { slug, onSelect }: { slug: Slug; onSelect: ( slug: Slug ) => void } ) {
	const canCreate = useCanCreate( slug );
	const { createPromotion, icon, labels } = getSiteContentType( slug );
	const promotion = createPromotion && isSiteContentCreateLocked( slug ) ? createPromotion : undefined;

	return (
		<CreateMenuItem
			disabled={ ! canCreate && ! promotion }
			icon={ icon }
			label={ labels.singular_name }
			onSelect={ () => onSelect( slug ) }
			promotion={ promotion }
		/>
	);
}

export default function ContentPanelHeaderAdd() {
	const { requestCreate } = useContentPanelCoordinator();
	const { accessiblePostTypes: accessibleSlugs } = useAccessiblePanelPostTypes();
	const popupState = usePopupState( {
		variant: 'popover',
		popupId: 'elementor-content-panel-header-add',
	} );
	const showPopupsUpsell = ! isSiteContentType( POPUPS_CONTENT_TYPE_SLUG );

	const handleSelectType = ( slug: Slug ) => {
		popupState.close();
		requestAnimationFrame( () => {
			requestCreate( slug );
		} );
	};

	return (
		<>
			<ContentPanelAddIconButton aria-label={ __( 'Add new', 'elementor' ) } { ...bindTrigger( popupState ) } />
			<Menu { ...bindMenu( popupState ) }>
				{ accessibleSlugs.map( ( slug ) => (
					<ContentTypeCreateMenuItem key={ slug } onSelect={ handleSelectType } slug={ slug } />
				) ) }
				{ showPopupsUpsell && (
					<CreateMenuItem
						icon={ POPUPS_UPSELL_ICON }
						label={ __( 'Popup', 'elementor' ) }
						onSelect={ () => {} }
						promotion={ getPopupsUpsellPromotion() }
					/>
				) }
			</Menu>
		</>
	);
}
