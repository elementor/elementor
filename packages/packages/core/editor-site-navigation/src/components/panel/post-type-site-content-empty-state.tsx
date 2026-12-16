import * as React from 'react';
import { Button } from '@elementor/ui';

import { getSiteContentType } from '../../content-types';
import { usePostListContext } from '../../contexts/post-list-context';
import useCanCreate from '../../hooks/use-can-create';
import { SiteContentEmptyState } from './site-content-empty-state';

type Props = {
	onCreate: () => void;
};

export function PostTypeSiteContentEmptyState( { onCreate }: Props ) {
	const { type } = usePostListContext();
	const canCreate = useCanCreate( type );
	const { icon: Icon, messages } = getSiteContentType( type );

	return (
		<SiteContentEmptyState
			action={
				<Button
					color="secondary"
					disabled={ ! canCreate }
					onClick={ onCreate }
					size="small"
					sx={ { mt: 1.5 } }
					variant="outlined"
				>
					{ messages.emptyCta }
				</Button>
			}
			description={ messages.emptyDescription }
			icon={ <Icon fontSize="large" sx={ { color: 'text.secondary' } } /> }
			title={ messages.emptyTitle }
		/>
	);
}
