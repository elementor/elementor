import * as React from 'react';
import { Box, Skeleton, Stack } from '@elementor/ui';

import { type Slug } from '../../api/post';
import { PostListContextProvider } from '../../contexts/post-list-context';
import { getSiteContentSections } from '../../site-content-sections';
import { type SiteContentView } from '../../site-content-view';
import { SiteContentHome } from './site-content-home';
import PostsCollapsibleList from './posts-list/posts-collapsible-list';
import UserLoadError from './user-load-error';

type ShellPanelBodyContentProps = {
	accessiblePostTypes: Slug[];
	currentView: SiteContentView;
	isUserPending: boolean;
	onListError: () => void;
	onSelectSection: ( sectionId: string ) => void;
	showUserLoadError: boolean;
};

export default function ShellPanelBodyContent( {
	accessiblePostTypes,
	currentView,
	isUserPending,
	onListError,
	onSelectSection,
	showUserLoadError,
}: ShellPanelBodyContentProps ) {
	if ( isUserPending ) {
		return (
			<Stack spacing={ 1 } sx={ { px: 2, py: 1 } }>
				<Skeleton animation="wave" height={ 28 } variant="rounded" width="100%" />
				<Skeleton animation="wave" height={ 28 } variant="rounded" width="80%" />
			</Stack>
		);
	}

	if ( showUserLoadError ) {
		return <UserLoadError />;
	}

	if ( currentView === null ) {
		return <SiteContentHome accessiblePostTypes={ accessiblePostTypes } onSelect={ onSelectSection } />;
	}

	const isPostTypeSection = accessiblePostTypes.includes( currentView as Slug );
	const extraSections = getSiteContentSections();
	const registeredSection = extraSections.find( ( section ) => section.id === currentView );

	if ( isPostTypeSection ) {
		return (
			<PostListContextProvider type={ currentView as Slug } setError={ onListError }>
				<PostsCollapsibleList layout="flat" />
			</PostListContextProvider>
		);
	}

	if ( registeredSection ) {
		return <Box sx={ { width: '100%', flex: 1, minHeight: 0 } }>{ registeredSection.render() }</Box>;
	}

	return (
		<SiteContentHome accessiblePostTypes={ accessiblePostTypes } onSelect={ onSelectSection } />
	);
}