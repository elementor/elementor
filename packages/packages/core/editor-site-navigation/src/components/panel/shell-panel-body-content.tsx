import * as React from 'react';
import { Skeleton, Stack } from '@elementor/ui';

import { type Slug } from '../../api/post';
import { type SiteContentView } from '../../contexts/content-panel-coordinator';
import PostsCollapsibleList from './posts-list/posts-collapsible-list';
import { SiteContentHome } from './site-content-home';
import UserLoadError from './user-load-error';

type ShellPanelBodyContentProps = {
	accessiblePostTypes: Slug[];
	currentView: SiteContentView;
	isUserPending: boolean;
	onSelectSection: ( sectionId: string ) => void;
	showUserLoadError: boolean;
};

export default function ShellPanelBodyContent( {
	accessiblePostTypes,
	currentView,
	isUserPending,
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

	if ( accessiblePostTypes.includes( currentView ) ) {
		return <PostsCollapsibleList layout="flat" />;
	}

	return <SiteContentHome accessiblePostTypes={ accessiblePostTypes } onSelect={ onSelectSection } />;
}
