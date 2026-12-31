import apiFetch from '@wordpress/api-fetch';

import { getSiteContentType, getSiteContentTypeCapability, getSiteContentTypes } from '../content-types';
import { DEFAULT_SITE_CONTENT_SORT, getRestOrderForSiteContentSort } from '../site-content-sort';
import { type Post } from '../types';

export type NewPost = {
	title: string;
	status: 'publish' | 'draft';
};

export type UpdatePost = {
	id: number;
	status?: 'draft' | 'publish';
	title?: string;
};

/** A registered site content type slug, see `registerSiteContentType`. */
export type Slug = string;

function getRestPath( postTypeSlug: Slug ) {
	return `/wp/v2/${ getSiteContentType( postTypeSlug ).restBase }`;
}

export function getPanelPostTypeSlugs(): Slug[] {
	return getSiteContentTypes().map( ( { slug } ) => slug );
}

export function getPostTypeCreateCapability( postTypeSlug: Slug ): string {
	return getSiteContentTypeCapability( getSiteContentType( postTypeSlug ) );
}

export function getAccessiblePanelPostTypes( capabilities: Record< string, boolean > ): Slug[] {
	return getPanelPostTypeSlugs().filter( ( slug ) => capabilities[ getPostTypeCreateCapability( slug ) ] );
}

export function canAccessSiteContentPanel( capabilities: Record< string, boolean > ): boolean {
	return getAccessiblePanelPostTypes( capabilities ).length > 0;
}

export function getCannotEditPanelItemMessage( postTypeSlug: Slug ): string {
	return getSiteContentType( postTypeSlug ).messages.cannotEdit;
}

export const POST_PER_PAGE = 10;

export const COUNT_QUERY_PER_PAGE = 1;

type WpPostsResponse = {
	json: () => Promise< Post[] >;
	headers: {
		get: ( key: string ) => string | null;
	};
};

export type PostsResponse = {
	data: Post[];
	totalPages: number;
	totalPosts: number;
	currentPage: number;
};

export const getRequest = async (
	postTypeSlug: Slug,
	page: number,
	search = '',
	status: string = 'any',
	perPage = POST_PER_PAGE,
	sort = DEFAULT_SITE_CONTENT_SORT
): Promise< PostsResponse > => {
	const baseUri = getRestPath( postTypeSlug );

	const keys: Array< keyof Post > = [ 'id', 'type', 'title', 'link', 'status', 'user_can' ];
	const { order, orderby } = getRestOrderForSiteContentSort( sort );

	const queryParams = new URLSearchParams( {
		status,
		order,
		orderby,
		page: page.toString(),
		per_page: perPage.toString(),
		_fields: keys.join( ',' ),
		...getSiteContentType( postTypeSlug ).restQueryParams,
	} );

	const trimmedSearch = search.trim();

	if ( trimmedSearch ) {
		queryParams.set( 'search', trimmedSearch );
	}

	const uri = baseUri + '?' + queryParams.toString();

	const result = await apiFetch< WpPostsResponse >( { path: uri, parse: false } );
	const data = await result.json();

	const totalPages = Number( result.headers.get( 'x-wp-totalpages' ) );
	const totalPosts = Number( result.headers.get( 'x-wp-total' ) );

	return {
		data,
		totalPages,
		totalPosts,
		currentPage: page,
	};
};

export const createRequest = ( postTypeSlug: Slug, newPost: NewPost ) => {
	const { create } = getSiteContentType( postTypeSlug );

	if ( create ) {
		return create( newPost.title );
	}

	return apiFetch< { id: number } >( {
		path: getRestPath( postTypeSlug ),
		method: 'POST',
		data: newPost,
	} );
};

export const updateRequest = ( postTypeSlug: Slug, updatedPost: UpdatePost ) => {
	const path = getRestPath( postTypeSlug );
	const { id, ...data } = updatedPost;

	return apiFetch( {
		path: `${ path }/${ id }`,
		method: 'POST',
		data,
	} );
};

export const deleteRequest = ( postTypeSlug: Slug, postId: number, force = false ) => {
	const path = getRestPath( postTypeSlug );
	const forceQuery = force ? '?force=true' : '';

	return apiFetch( {
		path: `${ path }/${ postId }${ forceQuery }`,
		method: 'DELETE',
	} );
};

export const fetchPostsTotal = async ( postTypeSlug: Slug, status = 'any', search = '' ): Promise< number > => {
	const response = await getRequest( postTypeSlug, 1, search, status, COUNT_QUERY_PER_PAGE );

	return response.totalPosts;
};

export const duplicateRequest = ( originalPost: UpdatePost ) => {
	const path = `/elementor/v1/site-navigation/duplicate-post`;

	return apiFetch< { post_id: number } >( {
		path,
		method: 'POST',
		data: {
			post_id: originalPost.id,
			title: originalPost.title,
		},
	} );
};
