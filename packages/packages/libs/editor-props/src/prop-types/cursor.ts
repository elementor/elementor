import { z } from '@elementor/schema';

import { createPropUtils } from '../utils/create-prop-utils';

export const cursorPropTypeUtil = createPropUtils( 'cursor', z.string().nullable() );

export type CursorPropValue = z.infer< typeof cursorPropTypeUtil.schema >;
