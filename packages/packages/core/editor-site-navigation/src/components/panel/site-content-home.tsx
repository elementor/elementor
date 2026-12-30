import * as React from 'react';
import { ChevronRightIcon } from '@elementor/icons';
import { Box, Chip, Rotate, Skeleton, Stack, Typography, useTheme } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type Slug } from '../../api/post';
import { getSiteContentType } from '../../content-types';
import { type ContentPanelSectionId } from '../../contexts/content-panel-coordinator';
import { usePostsBaselineTotal } from '../../hooks/use-posts-baseline-total';
import { getSiteContentPanelSectionDescriptors } from '../../site-content-panel-sections';
import { onKeyboardClick } from '../../utils/keyboard-click';
import { trackSiteContent } from '../../utils/tracking';

type HomeItem = {
	id: ContentPanelSectionId;
	title: string;
	description?: string;
	icon: React.ReactElement;
};

export type SiteContentHomeProps = {
	accessiblePostTypes: Slug[];
	onSelect: ( sectionId: ContentPanelSectionId ) => void;
};

export function SiteContentHome( { accessiblePostTypes, onSelect }: SiteContentHomeProps ) {
	const isRtl = 'rtl' === useTheme().direction;
	const items: HomeItem[] = getSiteContentPanelSectionDescriptors( accessiblePostTypes ).map( ( descriptor ) => {
		const { icon: Icon, hubSubtitle } = getSiteContentType( descriptor.id );

		return {
			id: descriptor.id,
			title: descriptor.label,
			description: hubSubtitle,
			icon: <Icon fontSize="small" color="action" />,
		};
	} );

	return (
		<Stack
			role="list"
			aria-label={ __( 'Site content sections', 'elementor' ) }
			sx={ {
				flex: 1,
				minHeight: 0,
				overflow: 'auto',
				px: 2,
				py: 1.5,
				gap: 1,
			} }
		>
			{ items.map( ( item ) => (
				<Box key={ item.id } role="listitem">
					<HomeRow { ...item } isRtl={ isRtl } onSelect={ () => onSelect( item.id ) } />
				</Box>
			) ) }
		</Stack>
	);
}

type HomeRowProps = HomeItem & {
	isRtl: boolean;
	onSelect: () => void;
};

function HomeRow( { title, description, icon, id, isRtl, onSelect }: HomeRowProps ) {
	const { data: itemsCount } = usePostsBaselineTotal( id, true, 'any' );
	const handleSelect = () => {
		trackSiteContent( 'sectionOpened', { section: id, items_count: itemsCount } );
		onSelect();
	};

	return (
		<Box
			role="button"
			tabIndex={ 0 }
			aria-label={ title }
			onClick={ handleSelect }
			onKeyDown={ onKeyboardClick( handleSelect ) }
			sx={ {
				display: 'flex',
				alignItems: 'center',
				gap: 1.5,
				px: 1.5,
				py: 1.25,
				cursor: 'pointer',
				borderRadius: 1,
				border: 1,
				borderColor: 'divider',
				'&:hover': { bgcolor: 'action.hover' },
				outline: 'none',
				'&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
			} }
		>
			{ icon }
			<Stack sx={ { flex: 1, minWidth: 0 } }>
				<Typography variant="body2" fontWeight="bold">
					{ title }
				</Typography>
				{ description ? (
					<Typography variant="caption" color="text.secondary">
						{ description }
					</Typography>
				) : null }
			</Stack>
			<HubCountBadge postTypeSlug={ id } />
			<Rotate in={ isRtl }>
				<ChevronRightIcon fontSize="small" color="action" />
			</Rotate>
		</Box>
	);
}

function HubCountBadge( { postTypeSlug }: { postTypeSlug: Slug } ) {
	const { data, isPending } = usePostsBaselineTotal( postTypeSlug, true, 'any' );

	if ( isPending ) {
		return <Skeleton variant="circular" width={ 24 } height={ 24 } />;
	}

	if ( data === undefined ) {
		return null;
	}

	return <Chip size="tiny" variant="default" label={ String( data ) } />;
}
