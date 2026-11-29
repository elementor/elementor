import * as React from 'react';
import { ChevronRightIcon, PageTypeIcon, PostTypeIcon } from '@elementor/icons';
import { Box, Chip, Rotate, Skeleton, Stack, Typography, useTheme } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { postTypesMap, type Slug } from '../../api/post';
import { type ContentPanelSectionId } from '../../contexts/content-panel-coordinator';
import { usePostsBaselineTotal } from '../../hooks/use-posts-baseline-total';
import { getIconsMap } from '../../icons-map';
import { getSiteContentPanelSectionDescriptors } from '../../site-content-panel-sections';
import { getSiteContentSectionById } from '../../site-content-sections';
import { onKeyboardClick } from '../../utils/keyboard-click';

const POST_TYPE_ICONS: Record< Slug, typeof PageTypeIcon > = {
	page: PageTypeIcon,
	post: PostTypeIcon,
};

const POST_TYPE_SUBTITLES: Record< Slug, string > = {
	page: __( 'Website pages', 'elementor' ),
	post: __( 'Articles & blog content', 'elementor' ),
};

type HomeItem = {
	hubCount?: React.ReactNode;
	id: ContentPanelSectionId;
	title: string;
	description?: string;
	icon: React.ReactElement;
	isPostType: boolean;
};

export type SiteContentHomeProps = {
	accessiblePostTypes: Slug[];
	onSelect: ( sectionId: ContentPanelSectionId ) => void;
};

export function SiteContentHome( { accessiblePostTypes, onSelect }: SiteContentHomeProps ) {
	const isRtl = 'rtl' === useTheme().direction;
	const items: HomeItem[] = getSiteContentPanelSectionDescriptors( accessiblePostTypes ).map( ( descriptor ) => {
		const isPostType = descriptor.id in postTypesMap;

		if ( isPostType ) {
			const slug = descriptor.id as Slug;
			const Icon = POST_TYPE_ICONS[ slug ];
			return {
				id: descriptor.id,
				title: descriptor.label,
				description: POST_TYPE_SUBTITLES[ slug ],
				icon: <Icon fontSize="small" color="action" />,
				isPostType: true,
			};
		}

		const RegisteredIcon = getIconsMap()[ descriptor.id ] ?? PageTypeIcon;
		const registeredSection = getSiteContentSectionById( descriptor.id );

		return {
			description: registeredSection?.description,
			hubCount: registeredSection?.renderHubCount?.(),
			id: descriptor.id,
			title: descriptor.label,
			icon: <RegisteredIcon fontSize="small" color="action" />,
			isPostType: false,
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

function HomeRow( { hubCount, title, description, icon, id, isPostType, isRtl, onSelect }: HomeRowProps ) {
	return (
		<Box
			role="button"
			tabIndex={ 0 }
			aria-label={ title }
			onClick={ onSelect }
			onKeyDown={ onKeyboardClick( onSelect ) }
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
			{ isPostType ? <HubCountBadge postTypeSlug={ id as Slug } /> : hubCount }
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
