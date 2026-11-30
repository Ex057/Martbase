import { getVariableDisplayName } from './StepDataPreview';

test('uses the entered alias as the variable display label', () => {
  expect(
    getVariableDisplayName(
      'abc12345678',
      [
        {
          variableId: 'abc12345678',
          variableName: 'ANC 3 Coverage',
          variableType: 'dataElement',
          instanceId: 1,
          instanceName: 'Production',
          alias: ' ANC 3 Coverage ',
        },
      ],
      'anc_3_coverage',
    ),
  ).toBe('ANC 3 Coverage');
});

test('uses the source display name when no alias is set', () => {
  expect(
    getVariableDisplayName(
      'abc12345678',
      [
        {
          variableId: 'abc12345678',
          variableName: 'ANC 3 Coverage',
          variableType: 'dataElement',
          instanceId: 1,
          instanceName: 'Production',
        },
      ],
      'ANC coverage from DHIS2',
    ),
  ).toBe('ANC coverage from DHIS2');
});
