#!/usr/bin/env python
"""Create PostgreSQL database if it doesn't exist"""
import psycopg2
from psycopg2 import sql

# Connection parameters (connect to default postgres database first)
conn_params = {
    'host': 'localhost',
    'port': 5432,
    'user': 'postgres',
    'password': 'postgres',
    'database': 'postgres'  # Connect to default postgres database
}

database_name = 'commodity_erp'

try:
    # Connect to the default postgres database
    conn = psycopg2.connect(**conn_params)
    conn.autocommit = True
    cursor = conn.cursor()
    
    # Check if database exists
    cursor.execute("SELECT 1 FROM pg_database WHERE datname = %s;", (database_name,))
    exists = cursor.fetchone()
    
    if not exists:
        # Create database if it doesn't exist
        cursor.execute(sql.SQL("CREATE DATABASE {}").format(
            sql.Identifier(database_name)
        ))
        print(f"Database '{database_name}' created successfully.")
    else:
        print(f"Database '{database_name}' already exists.")
    
    cursor.close()
    conn.close()
except Exception as e:
    print(f"Error: {e}")
