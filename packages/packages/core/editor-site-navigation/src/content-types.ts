import { type ElementType } from 'react';
import { PageTypeIcon, PostTypeIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

export type SiteContentCreatePromotion = {
	content: string;
	ctaText?: string;
	title: string;
	trackingTargetName: string;
	upgradeUrl: string;
};

export type SiteContentType = {
	/** Unique id; also the section id in the panel and the key of its queries. */
	slug: string;
	labels: {
		singular_name: string;
		plural_name: string;
	};
	icon: ElementType;
	/** Subtitle under the label on the panel's home screen. */
	hubSubtitle?: string;
	/** Lower comes first on the home screen and in the "Add new" menu. */
	priority?: number;
	/** WordPress REST base, as in `/wp/v2/{restBase}`. */
	restBase: string;
	/** Extra query arguments sent with every list request. */
	restQueryParams?: Record< string, string >;
	/** WordPress capability the user needs to see and create this type. */
	capability: string;
	supportsHomepage?: boolean;
	/** Show the "View" row action. Defaults to `true`. */
	supportsView?: boolean;
	/** Creates a new item and resolves with its id. Defaults to a draft created via the REST base. */
	create?: ( title: string ) => Promise< { id: number } >;
	/** When it returns true, the create actions open `createPromotion` instead of creating. */
	isCreateLocked?: () => boolean;
	createPromotion?: SiteContentCreatePromotion;
	messages: {
		cannotEdit: string;
		deleteDialogBody: string;
		emptyTitle: string;
		emptyDescription: string;
		emptyCta: string;
	};
};

const DEFAULT_PRIORITY = 0;

/**
 * Core's template library (`includes/template-library/sources/local.php`) answers 403 to every REST request whose route
 * contains this base unless the user has `manage_options`. A type listed from it is unusable for anyone else, whatever
 * capability it registers, so it needs that capability to be shown at all.
 */
const TEMPLATE_LIBRARY_REST_BASE = 'elementor_library';
const TEMPLATE_LIBRARY_REST_CAPABILITY = 'manage_options';

function getDefaultContentTypes(): SiteContentType[] {
	return [
		{
			slug: 'page',
			labels: {
				singular_name: __( 'Page', 'elementor' ),
				plural_name: __( 'Pages', 'elementor' ),
			},
			icon: PageTypeIcon,
			hubSubtitle: __( 'Website pages', 'elementor' ),
			priority: 10,
			restBase: 'pages',
			capability: 'edit_pages',
			supportsHomepage: true,
			messages: {
				cannotEdit: __( 'You cannot edit this page.', 'elementor' ),
				deleteDialogBody: __( 'The page will be moved to Trash. You can restore it from there.', 'elementor' ),
				emptyTitle: __( 'No pages yet', 'elementor' ),
				emptyDescription: __( 'Create your first page to start building your website.', 'elementor' ),
				emptyCta: __( 'Create a page', 'elementor' ),
			},
		},
		{
			slug: 'post',
			labels: {
				singular_name: __( 'Post', 'elementor' ),
				plural_name: __( 'Posts', 'elementor' ),
			},
			icon: PostTypeIcon,
			hubSubtitle: __( 'Blog & articles', 'elementor' ),
			priority: 20,
			restBase: 'posts',
			capability: 'edit_posts',
			supportsHomepage: false,
			messages: {
				cannotEdit: __( 'You cannot edit this post.', 'elementor' ),
				deleteDialogBody: __( 'The post will be moved to Trash. You can restore it from there.', 'elementor' ),
				emptyTitle: __( 'No posts yet', 'elementor' ),
				emptyDescription: __( 'Create your first post to share articles, news, and updates.', 'elementor' ),
				emptyCta: __( 'Create a post', 'elementor' ),
			},
		},
	];
}

const registeredContentTypes = new Map< string, SiteContentType >();

function registerDefaults() {
	getDefaultContentTypes().forEach( ( contentType ) => registeredContentTypes.set( contentType.slug, contentType ) );
}

registerDefaults();

export function registerSiteContentType( contentType: SiteContentType ) {
	registeredContentTypes.set( contentType.slug, contentType );
}

export function isSiteContentType( slug: string | null | undefined ): slug is string {
	return !! slug && registeredContentTypes.has( slug );
}

export function getSiteContentType( slug: string ): SiteContentType {
	const contentType = registeredContentTypes.get( slug );

	if ( ! contentType ) {
		throw new Error( `Site content type "${ slug }" is not registered.` );
	}

	return contentType;
}

export function getSiteContentTypes(): SiteContentType[] {
	return Array.from( registeredContentTypes.values() ).sort(
		( first, second ) => ( first.priority ?? DEFAULT_PRIORITY ) - ( second.priority ?? DEFAULT_PRIORITY )
	);
}

// The capability the user needs to see and create a type, including what its REST base requires.
export function getSiteContentTypeCapability( contentType: SiteContentType ): string {
	if ( contentType.restBase === TEMPLATE_LIBRARY_REST_BASE ) {
		return TEMPLATE_LIBRARY_REST_CAPABILITY;
	}

	return contentType.capability;
}

export function isSiteContentCreateLocked( slug: string ): boolean {
	return getSiteContentType( slug ).isCreateLocked?.() ?? false;
}

/** Restores the built-in Pages and Posts types only. For tests. */
export function resetSiteContentTypes() {
	registeredContentTypes.clear();
	registerDefaults();
}
