import * as React from 'react';
import { type DefaultStylesHeaderProps } from '@elementor/editor-default-styles';

import { AngieGenerateButton } from '../angie-generate-button';
import { ANGIE_PROMPTS } from '../prompts';

export const AngieDefaultStylesHeaderAction = ( { tag }: DefaultStylesHeaderProps ) => (
	<AngieGenerateButton prompt={ ANGIE_PROMPTS.defaultStylesManager( tag ) } />
);
