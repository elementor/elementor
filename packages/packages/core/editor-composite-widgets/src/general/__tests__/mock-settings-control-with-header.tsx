import * as React from 'react';
import { type Control } from '@elementor/editor-elements';

import { RemovablePartControlHeaderSwitch } from '../removable-part-control-header-switch';

type MockSettingsControlProps = {
	control: Control;
	elementId?: string;
	targetsSuffix?: string;
	useElement: () => { element: { id: string } };
};

export function MockSettingsControlWithHeader( {
	control,
	elementId,
	targetsSuffix = '',
	useElement,
}: MockSettingsControlProps ) {
	const { element } = useElement();
	const bind = control.value.bind;
	const controlType = control.value.type;

	return (
		<div>
			<div data-control-header="true">
				{ control.value.label }
				<RemovablePartControlHeaderSwitch
					elementId={ elementId ?? element.id }
					controlType={ controlType }
					bind={ bind }
					path={ [ bind ] }
				/>
			</div>
			<div
				data-control-variant={ control.value.props?.controlVariant }
				data-layout={ control.value.meta?.layout }
			>
				{ `${ control.value.label } -> ${ element.id }${ targetsSuffix }` }
			</div>
		</div>
	);
}
