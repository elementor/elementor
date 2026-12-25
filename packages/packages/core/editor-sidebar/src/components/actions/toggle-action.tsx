import * as React from 'react';

import { runSidebarNavigation } from '../../navigation-guard';
import Action, { type Props } from './action';

export default function ToggleAction( { onClick, ...props }: Props ) {
	const handleClick = onClick && ! props.selected ? () => runSidebarNavigation( onClick ) : onClick;

	return <Action { ...props } onClick={ handleClick } />;
}
