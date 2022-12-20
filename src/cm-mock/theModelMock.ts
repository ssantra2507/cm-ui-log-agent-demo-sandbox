export const mockModel = [
    {
        Name: 'Ctrl+C& V 69701',
        Active: true,
        ApplyAlways: false,
        EventType: 'On Load/Change',
        RootCondition: {
            Conditions: [
                {
                    Dictionary: 'None',
                    FieldID: 7,
                    FieldTerm: {
                        OID: 7,
                        Name: 'Bug 69701',
                        Code: ''
                    },
                    FieldType: {
                        OID: 31,
                        Name: 'CHECKBOX',
                        Code: 'CK'
                    },
                    GroupName: '',
                    IsValue: true,
                    LogicalOperator: 'And',
                    Operator: 'Equal',
                    ExpandNode: false,
                    Values: [
                        {
                            UserEntered: 'True',
                            FieldID: 0
                        }
                    ]
                }
            ],
            Dictionary: 'None',
            FieldID: 0,
            FieldType: {
                OID: 0,
                Name: '',
                Code: ''
            },
            GroupName: '',
            IsValue: true,
            LogicalOperator: 'And',
            Operator: 'Group',
            ExpandNode: false
        },
        Actions: [
            {
                Action: 'Visible',
                FieldIDs: [
                    {
                        OID: 9,
                        Name: 'Ctrl+C& V Comments[Inlcude Unicode]',
                        Code: ''
                    },
                    {
                        OID: 8,
                        Name: 'Ctrl+C& V Text [Include Unicode]',
                        Code: ''
                    },
                    {
                        OID: 10,
                        Name: 'Ctrl+C& V WP[Include Unicode]',
                        Code: ''
                    }
                ],
                Value: '',
                Dictionary: 'None',
                Message: ''
            }
        ],
        SystemRule: false
    }
];