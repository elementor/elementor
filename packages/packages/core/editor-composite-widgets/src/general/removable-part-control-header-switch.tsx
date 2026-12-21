import * as React from 'react';
import { type ControlHeaderProps } from '@elementor/editor-controls';

import { PartEnabledSwitch } from './part-enabled-switch';
import { useRemovablePartFieldTargetContext } from './removable-part-field-target-context';

export function RemovablePartControlHeaderSwitch( { elementId, bind }: ControlHeaderProps ) {
	const context = useRemovablePartFieldTargetContext();

	if ( ! context?.target || context.target.elementId !== elementId || context.target.bind !== bind ) {
		return null;
	}

	return <PartEnabledSwitch parentId={ context.parentId } part={ context.part } label={ context.label } />;
}
