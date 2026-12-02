import * as React from 'react';
import { PageTypeIcon, PostTypeIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { type Slug } from '../../api/post';
import { usePostListContext } from '../../contexts/post-list-context';
import useCanCreate from '../../hooks/use-can-create';
import { SiteContentEmptyState } from './site-content-empty-state';
import { SiteContentOutlinedActionButton } from './site-content-outlined-action-button';

type PostTypeEmptyStateSlug = Extract< Slug, 'page' | 'post' >;

const POST_TYPE_EMPTY_STATE: Record<
	PostTypeEmptyStateSlug,
	{ description: string; icon: React.ReactElement; title: string }
> = {
	page: {
		icon: <PageTypeIcon fontSize="large" sx={ { color: 'text.secondary' } } />,
		title: __( 'No pages yet', 'elementor' ),
		description: __( 'Create your first page to start building your website.', 'elementor' ),
	},
	post: {
		icon: <PostTypeIcon fontSize="large" sx={ { color: 'text.secondary' } } />,
		title: __( 'No posts yet', 'elementor' ),
		description: __( 'Create your first post to share articles, news, and updates.', 'elementor' ),
	},
};

const POST_TYPE_EMPTY_STATE_CTA: Record< PostTypeEmptyStateSlug, string > = {
	page: __( 'Create a page', 'elementor' ),
	post: __( 'Create a post', 'elementor' ),
};

type Props = {
	type: PostTypeEmptyStateSlug;
};

export function PostTypeSiteContentEmptyState( { type }: Props ) {
	const { setEditMode } = usePostListContext();
	const canCreate = useCanCreate( type );
	const { description, icon, title } = POST_TYPE_EMPTY_STATE[ type ];
	const ctaLabel = POST_TYPE_EMPTY_STATE_CTA[ type ];

	return (
		<SiteContentEmptyState
			action={
				<SiteContentOutlinedActionButton
					disabled={ ! canCreate }
					onClick={ () => setEditMode( { mode: 'create', details: {} } ) }
				>
					{ ctaLabel }
				</SiteContentOutlinedActionButton>
			}
			description={ description }
			icon={ icon }
			title={ title }
		/>
	);
}
