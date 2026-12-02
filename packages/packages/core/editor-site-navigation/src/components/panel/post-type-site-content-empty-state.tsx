import * as React from 'react';
import { PageTypeIcon, PostTypeIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { type Slug } from '../../api/post';
import { SiteContentEmptyState } from './site-content-empty-state';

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

type Props = {
	type: PostTypeEmptyStateSlug;
};

export function PostTypeSiteContentEmptyState( { type }: Props ) {
	const { description, icon, title } = POST_TYPE_EMPTY_STATE[ type ];

	return <SiteContentEmptyState description={ description } icon={ icon } title={ title } />;
}
