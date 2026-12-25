import * as React from 'react';
import { forwardRef, type MouseEvent, useImperativeHandle, useRef } from 'react';
import { Stack } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { getSiteContentType, isSiteContentCreateLocked } from '../../content-types';
import { usePostListContext } from '../../contexts/post-list-context';
import useCanCreate from '../../hooks/use-can-create';
import ContentPanelAddIconButton from './content-panel-add-icon-button';
import { CreatePromotionChip, type CreatePromotionChipRef } from './create-promotion/create-promotion-chip';

export type SectionAddButtonRef = {
	togglePromotion: () => void;
};

type Props = {
	disabled?: boolean;
	onBeforeCreate?: () => void;
	onCreate: () => void;
};

const SectionAddButton = forwardRef< SectionAddButtonRef, Props >( ( { disabled, onBeforeCreate, onCreate }, ref ) => {
	const { type } = usePostListContext();
	const canCreate = useCanCreate( type );
	const promotionRef = useRef< CreatePromotionChipRef >( null );
	const { createPromotion, labels } = getSiteContentType( type );
	const isLocked = Boolean( createPromotion ) && isSiteContentCreateLocked( type );

	useImperativeHandle( ref, () => ( { togglePromotion: () => promotionRef.current?.toggle() } ), [] );

	const ariaLabel = sprintf(
		/* translators: %s: Post type singular name (e.g. Page, Post). */
		__( 'New %s', 'elementor' ),
		labels.singular_name
	);

	if ( isLocked && createPromotion ) {
		return (
			<Stack alignItems="center" direction="row">
				{ /* Not `disabled`, so it stays in the Tab order and Enter/Space opens the upgrade prompt. */ }
				<ContentPanelAddIconButton
					aria-label={ ariaLabel }
					onClick={ ( event: MouseEvent ) => {
						event.stopPropagation();
						onBeforeCreate?.();
						promotionRef.current?.toggle();
					} }
					sx={ { color: 'text.disabled', borderColor: 'action.disabled' } }
				/>
				<CreatePromotionChip ref={ promotionRef } promotion={ createPromotion } />
			</Stack>
		);
	}

	return (
		<ContentPanelAddIconButton
			aria-label={ ariaLabel }
			disabled={ disabled || ! canCreate }
			onClick={ ( event: MouseEvent ) => {
				event.stopPropagation();
				onBeforeCreate?.();
				onCreate();
			} }
		/>
	);
} );

export default SectionAddButton;
